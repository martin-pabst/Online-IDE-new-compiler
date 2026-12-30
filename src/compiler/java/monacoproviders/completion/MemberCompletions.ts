import * as monaco from 'monaco-editor';
import { IRange } from "../../../common/range/Range";
import { TokenType } from "../../TokenType";
import { IJavaClass } from "../../types/JavaClass";
import { JavaEnum } from "../../types/JavaEnum";
import { JavaField } from "../../types/JavaField";
import { IJavaInterface } from "../../types/JavaInterface";
import { JavaMethod } from "../../types/JavaMethod";
import { JavaPackage } from "../../types/JavaPackage";
import { JavaType } from "../../types/JavaType";
import { NonPrimitiveType } from "../../types/NonPrimitiveType";
import { StaticNonPrimitiveType } from "../../types/StaticNonPrimitiveType";
import { TypeVariable } from "../../types/TypeVariable";
import { Visibility } from "../../types/Visibility";
import { MonacoProviderLanguage } from "../MonacoProviderLanguage";
import { createItem, methodItem, variableItems } from "./CompletionItemFactory";
import { CompletionCategory } from "./CompletionRanking";

export type MemberOptions = {
    range: IRange,
    leftBracketAlreadyThere: boolean,
    visibilityUpTo: Visibility,
    /**
     * access via class identifier (Math.§) or in static context: only static members
     */
    onlyStatic: boolean,
    /**
     * offer class literal (Math.class) after class identifier
     */
    classLiteral?: boolean,
    /**
     * Object: interfaces and type variables have its members, too
     */
    objectType?: NonPrimitiveType,
    /**
     * depth of the type's own members for ranking (default 0)
     */
    depth?: number
}

/**
 * Members which the main class has for technical reasons
 */
const hiddenMembersOfMainClass = new Set(['args', 'fromJson', 'toJson', 'class']);

/**
 * Fields and methods of a type, e.g. after "a." or inside a class.
 */
export class MemberCompletions {

    private items: monaco.languages.CompletionItem[] = [];
    private seenFields: Set<string> = new Set();
    private seenMethods: Set<string> = new Set();

    private constructor(private options: MemberOptions) { }

    static ofType(type: JavaType, options: MemberOptions): monaco.languages.CompletionItem[] {
        let collector = new MemberCompletions(options);
        collector.addMembersOf(type, options.depth ?? 0);
        return collector.items;
    }

    private addMembersOf(type: JavaType, depth: number) {
        switch (type.kind) {
            case "static":
                this.options = { ...this.options, onlyStatic: true };
                this.addMembersOf((<StaticNonPrimitiveType>type).nonPrimitiveType, depth);
                break;
            case "class":
            case "parameterizedClass":
            case "enum":
                this.addMembersOfClass(<IJavaClass | JavaEnum>type, depth);
                break;
            case "interface":
            case "parameterizedInterface":
                this.addMembersOfInterface(<IJavaInterface>type, depth);
                if (!this.options.onlyStatic && this.options.objectType) this.addMembersOfClass(<IJavaClass>this.options.objectType, depth + 1);
                break;
            case "typeVariable":
                for (let bound of (<TypeVariable>type).bounds) this.addMembersOf(bound, depth);
                if (!(<TypeVariable>type).bounds.some(b => b.kind == "class" || b.kind == "parameterizedClass") && this.options.objectType) {
                    this.addMembersOfClass(<IJavaClass>this.options.objectType, depth + 1);
                }
                break;
            case "array":
                this.items.push(createItem({
                    label: "length", insertText: "length", kind: monaco.languages.CompletionItemKind.Field,
                    detail: "int", documentation: MonacoProviderLanguage.numberOfElementsInThisArray(),
                    range: this.options.range, category: CompletionCategory.Member
                }));
                break;
            case "package":
                this.addChildrenOfPackage(<JavaPackage>type);
                break;
        }
    }

    private isAccessible(member: { visibility: Visibility }, visibilityUpTo: Visibility): boolean {
        return member.visibility <= visibilityUpTo;
    }

    private isHidden(identifier: string, owner: NonPrimitiveType): boolean {
        if (identifier == "class") return !(this.options.onlyStatic && this.options.classLiteral);
        return owner.isMainClass && (hiddenMembersOfMainClass.has(identifier) || identifier.startsWith("$"));
    }

    private addMembersOfClass(klass: IJavaClass | JavaEnum, depth: number) {
        let visibilityUpTo = this.options.visibilityUpTo;
        let interfaces: IJavaInterface[] = [];

        for (let c: IJavaClass | JavaEnum | undefined = klass; c; c = c.getExtends(), depth++) {
            this.addFields(c.getFields().filter(f => this.isAccessible(f, visibilityUpTo) && !this.isHidden(f.identifier, klass)), depth);
            this.addMethods(c.getOwnMethods().filter(m => !m.isConstructor && this.isAccessible(m, visibilityUpTo) &&
                !this.isHidden(m.identifier, klass)), depth);
            for (let intf of c.getImplements()) interfaces.push(intf, ...intf.getAllImplementedInterfaces());
            // private members of base classes are invisible
            if (visibilityUpTo == TokenType.keywordPrivate) visibilityUpTo = TokenType.keywordProtected;
            // the methods of Object (wait, notify, ...) are of no use in the main program
            if (klass.isMainClass) break;
        }

        // e.g. methods of an abstract class which it doesn't implement and default methods
        for (let intf of interfaces) {
            this.addMethods(intf.getOwnMethods().filter(m => !m.isStatic), depth);
        }
    }

    private addMembersOfInterface(intf: IJavaInterface, depth: number) {
        if (this.options.onlyStatic) {
            this.addFields(intf.getFields(), depth);
            this.addMethods(intf.getOwnMethods().filter(m => m.isStatic), depth);
        } else {
            this.addMethods(intf.getAllMethods().filter(m => !m.isStatic), depth);
        }
    }

    private addFields(fields: JavaField[], depth: number) {
        for (let field of fields) {
            if (field.isHiddenAlias || (this.options.onlyStatic && !field.isStatic())) continue;
            if (this.seenFields.has(field.identifier)) continue;    // field of subclass hides field of base class
            this.seenFields.add(field.identifier);
            this.items.push(...variableItems(field, this.options.range, CompletionCategory.Member, depth));
        }
    }

    private addMethods(methods: JavaMethod[], depth: number) {
        for (let method of methods) {
            if (this.options.onlyStatic && !method.isStatic) continue;
            // method of subclass overrides method of base class, but overloads get items of their own
            let signature = method.getSignatureWithoutReturnParameter();
            if (this.seenMethods.has(signature)) continue;
            this.seenMethods.add(signature);
            this.items.push(methodItem(method, this.options.range, this.options.leftBracketAlreadyThere, CompletionCategory.Member, depth));
        }
    }

    private addChildrenOfPackage(javaPackage: JavaPackage) {
        for (let child of javaPackage.childrenList) {
            let isPackage = child.kind == "package";
            this.items.push(createItem({
                label: child.identifier, insertText: child.identifier,
                kind: isPackage ? monaco.languages.CompletionItemKind.Module : monaco.languages.CompletionItemKind.Class,
                detail: child.getCompletionItemDetail(),
                documentation: () => child.getDocumentation(),
                range: this.options.range, category: CompletionCategory.Type
            }));
        }
    }

}
