import * as monaco from 'monaco-editor';
import { JavaAnnotationsArray } from "../../types/JavaAnnotations";
import { ContextOfKind } from "./CompletionRequest";
import { createItem } from "./CompletionItemFactory";
import { CompletionCategory } from "./CompletionRanking";

/**
 * Annotations which fit the declaration following the cursor
 */
export class AnnotationCompletions {

    static items(context: ContextOfKind<"annotation">): monaco.languages.CompletionItem[] {
        let inMainProgram = context.classContext?.isMainClass ?? true;

        let annotations = JavaAnnotationsArray.filter(annotation => {
            switch (context.target) {
                case "type": return annotation.beforeClass;
                case "method": return inMainProgram ? annotation.beforeMethodOfMainClass : annotation.beforeMethod;
                case "field": return !inMainProgram && annotation.beforeField;
                case "unknown": return true;
            }
        });

        return annotations.map(annotation => {
            let hasArgument = annotation.identifier == "Instance" || annotation.identifier == "Inject";
            return createItem({
                label: "@" + annotation.identifier,
                filterText: annotation.identifier,
                insertText: annotation.identifier + (hasArgument ? '("$0")' : ""),
                isSnippet: hasArgument,
                kind: monaco.languages.CompletionItemKind.Issue,
                detail: annotation.description,
                range: context.replaceRange,
                category: CompletionCategory.Keyword
            });
        });
    }

}
