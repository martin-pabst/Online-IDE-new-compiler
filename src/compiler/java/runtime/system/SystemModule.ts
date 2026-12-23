import { CodeFragment } from "../../../common/disassembler/CodeFragment.ts";
import { Program } from "../../../common/interpreter/Program";
import { Klass } from "../../../common/interpreter/StepFunction.ts";
import { JavaLibraryModule, LibraryKlassType } from "../../module/libraries/JavaLibraryModule";
import { ArrayCamera3dClass } from "../graphics/3d/camera/ArrayCamera3dClass.ts";
import { Box3dClass } from "../graphics/3d/Box3dClass.ts";
import { Camera3dClass } from "../graphics/3d/camera/Camera3dClass.ts";
import { Circle3dClass } from "../graphics/3d/Circle3dClass.ts";
import { Cone3dClass } from "../graphics/3d/Cone3dClass.ts";
import { Cylinder3dClass } from "../graphics/3d/Cylinder3dClass.ts";
import { Group3dClass } from "../graphics/3d/Group3dClass.ts";
import { AmbientLight3dClass } from "../graphics/3d/lights/AmbientLight3dClass.ts";
import { DirectionalLight3dClass } from "../graphics/3d/lights/DirectionalLight3dClass.ts";
import { Light3dClass } from "../graphics/3d/lights/Light3dClass.ts";
import { PointLight3dClass } from "../graphics/3d/lights/PointLight3dClass.ts";
import { BasicMaterial3dClass } from "../graphics/3d/materials/BasicMaterial3dClass.ts";
import { LambertMaterial3dClass } from "../graphics/3d/materials/LambertMaterial3dClass.ts";
import { Material3dClass } from "../graphics/3d/materials/Material3dClass.ts";
import { PhongMaterial3dClass } from "../graphics/3d/materials/PhongMaterial3dClass.ts";
import { PhysicallyBasedMaterial3dClass } from "../graphics/3d/materials/PhysicallyBasedMaterial3d.ts";
import { UnusedSpriteMaterial3dClass } from "../graphics/3d/materials/UnusedSpriteMaterial3dClass.ts";
import { TextureEnum } from "../graphics/3d/materials/TextureEnum.ts";
import { Matrix4Class } from "../graphics/3d/Matrix4Class.ts";
import { Mesh3dClass } from "../graphics/3d/Mesh3dClass.ts";
import { Object3dClass } from "../graphics/3d/Object3dClass.ts";
import { OrthographicCamera3dClass } from "../graphics/3d/camera/OrthographicCamera3dClass.ts";
import { PerspectiveCamera3dClass } from "../graphics/3d/camera/PerspectiveCamera3dClass.ts";
import { Plane3dClass } from "../graphics/3d/Plane3dClass.ts";
import { Ring3dClass } from "../graphics/3d/Ring3dClass.ts";
import { Sphere3dClass } from "../graphics/3d/Sphere3dClass.ts";
import { UnusedSprite3dClass } from "../graphics/3d/UnusedSprite3dClass.ts";
import { Torus3dClass } from "../graphics/3d/Torus3dClass.ts";
import { Vector3Class } from "../graphics/3d/Vector3Class.ts";
import { World3dClass } from "../graphics/3d/World3dClass.ts";
import { ActorClass } from "../graphics/ActorClass.ts";
import { AlignmentEnum } from "../graphics/AlignmentEnum.ts";
import { ArcClass } from "../graphics/ArcClass.ts";
import { BitmapClass } from "../graphics/BitmapClass.ts";
import { CircleClass } from "../graphics/CircleClass.ts";
import { CollisionPairClass } from "../graphics/CollisionPairClass.ts";
import { ColorClass } from "../graphics/ColorClass.ts";
import { DirectionEnum } from "../graphics/DirectionEnum.ts";
import { EllipseClass } from "../graphics/EllipseClass.ts";
import { FilledShapeClass } from "../graphics/FilledShapeClass.ts";
import { GroupClass } from "../graphics/GroupClass.ts";
import { ButtonClass } from "../graphics/gui/ButtonClass.ts";
import { ChangeListenerInterface } from "../graphics/gui/ChangeListenerInterface.ts";
import { CheckboxClass } from "../graphics/gui/CheckboxClass.ts";
import { GuiComponentClass } from "../graphics/gui/GuiComponentClass.ts";
import { GuiTextComponentClass } from "../graphics/gui/GuiTextComponentClass.ts";
import { RadioButtonClass } from "../graphics/gui/RadiobuttonClass.ts";
import { TextFieldClass } from "../graphics/gui/TextfieldClass.ts";
import { JavaHamsterClass, JavaHamsterWorldClass } from "../graphics/JavaHamsterClass.ts";
import { JavaKaraClass, JavaKaraWorldClass } from "../graphics/JavaKaraClass.ts";
import { LineClass } from "../graphics/LineClass.ts";
import { MouseListenerInterface } from "../graphics/MouseListenerInterface.ts";
import { PolygonClass } from "../graphics/PolygonClass.ts";
import { PositionClass } from "../graphics/PositionClass.ts";
import { PAppletClass } from "../graphics/processing/PAppletClass.ts";
import { RectangleClass } from "../graphics/RectangleClass.ts";
import { RepeatTypeEnum } from "../graphics/RepeatTypeEnum.ts";
import { RobotClass } from "../graphics/robot/RobotClass.ts";
import { RobotWorldClass } from "../graphics/robot/RobotWorldClass.ts";
import { RoundedRectangleClass } from "../graphics/RoundedRectangleClass.ts";
import { ScaleModeEnum } from "../graphics/ScaleModeEnum.ts";
import { SectorClass } from "../graphics/SectorClass.ts";
import { ShapeClass } from "../graphics/ShapeClass.ts";
import { SpriteClass, TileImageClass } from "../graphics/SpriteClass.ts";
import { SpriteLibraryEnum } from "../graphics/SpriteLibraryEnum.ts";
import { TextClass } from "../graphics/TextClass.ts";
import { TriangleClass } from "../graphics/TriangleClass.ts";
import { TurtleClass } from "../graphics/TurtleClass.ts";
import { WorldClass } from "../graphics/WorldClass.ts";
import { HttpClientClass } from "../network/HttpClientClass.ts";
import { HttpHeaderClass } from "../network/HttpHeaderClass.ts";
import { HttpRequestClass } from "../network/HttpRequestClass.ts";
import { HttpResponseClass } from "../network/HttpResponseClass.ts";
import { JsonElementClass } from "../network/JsonElementClass.ts";
import { JsonParserClass } from "../network/JsonParserClass.ts";
import { URLEncoder as URLEncoderClass } from "../network/URLEncoderClass.ts";
import { WebSocketClass } from "../network/WebSocketClass.ts";
import { WebSocketClientClass } from "../network/WebSocketClientClass.ts";
import { AssertionsClass } from "../unittests/AssertionsClass.ts";
import { VisualDebuggerClass } from "./javalang/VisualDebuggerClass.ts";
import { ConsoleClass } from "./additional/ConsoleClass.ts";
import { FilesClass } from "./additional/FilesClass.ts";
import { GamepadClass } from "./additional/GamepadClass.ts";
import { InputClass } from "./additional/InputClass.ts";
import { KeyClass } from "./additional/KeyClass.ts";
import { KeyListenerInterface } from "./additional/KeyListenerInterface.ts";
import { MathToolsClass } from "./additional/MathToolsClass.ts";
import { SoundClass } from "./additional/SoundClass.ts";
import { SystemToolsClass } from "./additional/SystemToolsClass.ts";
import { TimerClass } from "./additional/TimerClass.ts";
import { Vector2Class } from "./additional/Vector2Class.ts";
import { ArrayListClass } from "./collections/ArrayListClass.ts";
import { CollectionInterface } from "./collections/CollectionInterface.ts";
import { CollectionsClass } from "./collections/CollectionsClass.ts";
import { ComparableInterface } from "./collections/ComparableInterface.ts";
import { ComparatorInterface } from "./collections/ComparatorInterface.ts";
import { DequeInterface } from "./collections/DequeueInterface.ts";
import { EmptyStackExceptionClass } from "./collections/EmptyStackException.ts";
import { HashMapClass } from "./collections/HashMapClass.ts";
import { HashSetClass } from "./collections/HashSetClass.ts";
import { IterableInterface } from "./collections/IterableInterface.ts";
import { IteratorInterface } from "./collections/IteratorInterface.ts";
import { LinkedListClass } from "./collections/LinkedListClass.ts";
import { ListInterface } from "./collections/ListInterface.ts";
import { MapInterface } from "./collections/MapInterface.ts";
import { PriorityQueueClass } from "./collections/PriorityQueueClass.ts";
import { QueueInterface } from "./collections/QueueInterface.ts";
import { SetInterface } from "./collections/SetInterface.ts";
import { StackClass } from "./collections/StackClass.ts";
import { VectorClass } from "./collections/VectorClass.ts";
import { DayOfWeekEnum } from "./DayOfWeekEnum.ts";
import { BiConsumerInterface } from "./functional/BiConsumerInterface.ts";
import { ConsumerInterface } from "./functional/ConsumerInterface.ts";
import { FunctionInterface } from "./functional/FunctionInterface.ts";
import { ArithmeticExceptionClass } from "./javalang/ArithmeticExceptionClass.ts";
import { BigIntegerClass } from "./javalang/BigIntegerClass.ts";
import { ClassCastExceptionClass } from "./javalang/ClassCastExceptionClass.ts";
import { DecimalFormatClass } from "./javalang/DecimalFormatClass.ts";
import { PatternClass, PatternSyntaxExceptionClass } from "./javalang/PatternClass.ts";
import { MatcherClass } from "./javalang/MatcherClass.ts";
import { EnumClass } from "./javalang/EnumClass.ts";
import { ExceptionClass } from "./javalang/ExceptionClass.ts";
import { IllegalMonitorStateExceptionClass } from "./javalang/IllegalMonitorSateExceptionClass.ts";
import { IndexOutOfBoundsExceptionClass } from "./javalang/IndexOutOfBoundsExceptionClass.ts";
import { StringIndexOutOfBoundsExceptionClass } from "./javalang/StringIndexOutOfBoundsExceptionClass.ts";
import { StringMethods } from "./javalang/StringMethods.ts";
import { LocalDateTimeClass } from "./javalang/LocalDateTimeClass.ts";
import { DateTimeFormatterClass } from "./javalang/DateTimeFormatterClass.ts";
import { MathClass } from "./javalang/MathClass.ts";
import { MethodOfDestroyedGOExceptionClass } from "./javalang/MethodOfDestroyedGOExceptionClass.ts";
import { NullPointerExceptionClass } from "./javalang/NullPointerExceptionClass.ts";
import { ObjectClass, StringClass } from "./javalang/ObjectClassStringClass";
import { OptionalClass } from "./javalang/OptionalClass.ts";
import { PrimitiveStringClass } from "./javalang/PrimitiveStringClass.ts";
import { RandomClass } from "./javalang/RandomClass.ts";
import { RunnableInterface } from "./javalang/RunnableInterface.ts";
import { RuntimeExceptionClass } from "./javalang/RuntimeException.ts";
import { SemaphoreClass } from "./javalang/SemaphoreClass.ts";
import { PrintStreamClass, SystemClass } from "./javalang/SystemClass.ts";
import { ThreadClass, ThreadStateClass as ThreadStateEnum } from "./javalang/ThreadClass.ts";
import { StackOverflowErrorClass } from "./javalang/StackOverflowErrorClass.ts";
import { ThrowableClass } from "./javalang/ThrowableClass.ts";
import { BooleanPrimitiveType } from "./primitiveTypes/BooleanPrimitiveType";
import { BytePrimitiveType } from "./primitiveTypes/BytePrimitiveType";
import { CharPrimitiveType } from "./primitiveTypes/CharPrimitiveType";
import { DoublePrimitiveType } from "./primitiveTypes/DoublePrimitiveType";
import { FloatPrimitiveType } from "./primitiveTypes/FloatPrimitiveType";
import { IntPrimitiveType } from "./primitiveTypes/IntPrimitiveType";
import { LongPrimitiveType } from "./primitiveTypes/LongPrimitiveType";
import { NullType } from "./primitiveTypes/NullType.ts";
import { ShortPrimitiveType } from "./primitiveTypes/ShortPrimitiveType.ts";
import { StringPrimitiveType } from "./primitiveTypes/StringPrimitiveType.ts";
import { VoidPrimitiveType } from "./primitiveTypes/VoidPrimitiveType";
import { BooleanClass } from "./primitiveTypes/wrappers/BooleanClass.ts";
import { CharacterClass } from "./primitiveTypes/wrappers/CharacterClass.ts";
import { DoubleClass } from "./primitiveTypes/wrappers/DoubleClass.ts";
import { FloatClass } from "./primitiveTypes/wrappers/FloatClass.ts";
import { IntegerClass } from "./primitiveTypes/wrappers/IntegerClass";
import { LongClass } from "./primitiveTypes/wrappers/LongClass.ts";
import { NumberClass } from "./primitiveTypes/wrappers/NumberClass";
import { ShortClass } from "./primitiveTypes/wrappers/ShortClass.ts";
import { ByteClass } from "./primitiveTypes/wrappers/ByteClass.ts";
import { Sprite3dClass } from "../graphics/3d/FastSprite/Sprite3dClass.ts";
import { ClassClass } from "./ClassClass.ts";
import { Icosahedron3dClass } from "../graphics/3d/Icosahedron3dClass.ts";
import { CopyOnWriteArrayListClass } from "./collections/CopyOnWriteArrayListClass.ts";
import { StreamInterface } from "./collections/stream/StreamInterface.ts";
import { StreamBuilderInterface, SystemStreamBuilderClass, SystemStreamClass } from "./collections/stream/SystemStreamClass.ts";
import { PredicateInterface } from "./functional/PredicateInterface.ts";
import { IllegalArgumentExceptionClass } from "./javalang/IllegalArgumentException.ts";
import { IllegalFormatExceptionClass } from "./javalang/IllegalFormatExceptionClass.ts";
import { NumberFormatExceptionClass } from "./javalang/NumberFormatExceptionClass.ts";
import { StringFormatHelper } from "./javalang/StringFormatHelper.ts";
import { IllegalStateExceptionClass } from "./javalang/IllegalStateException.ts";
import { RecordClass } from "./javalang/RecordClass.ts";
import { MatchExceptionClass } from "./javalang/MatchExceptionClass.ts";
import { ObjectsClass } from "./javalang/ObjectsClass.ts";
import { BaseWorldClass } from "../graphics/BaseWorldClass.ts";
import { Line3Class } from "../graphics/3d/Line3Class.ts";
import { Object3dBatchClass } from "../graphics/3d/Object3dBatchClass.ts";
import { BatchedObject3dClass } from "../graphics/3d/BatchedObject3dClass.ts";
import { ArraysClass } from "./collections/ArraysClass.ts";
import { MqttHandlerInterface } from "../network/mqtt/MqttHandler.ts";
import { MqttClientClass } from "../network/mqtt/MqttClientClass.ts";
import { CloneableInterface } from "./javalang/CloneableInterface.ts";
import { CloneNotSupportedExceptionClass } from "./javalang/CloneNotSupportedExceptionClass.ts";
import { NoSuchElementExceptionClass } from "./javalang/NoSuchElementException.ts";
import { ConcurrentModificationExceptionClass } from "./javalang/ConcurrentModificationException.ts";
import { UnsupportedOperationExceptionClass } from "./javalang/UnsupportedOperationException.ts";
import { ArrayStoreExceptionClass } from "./javalang/ArrayStoreException.ts";
import { ExecutableInterface } from "./javalang/ExecutableInterface.ts";
import { ErrorClass } from "./javalang/ErrorClass.ts";
import { ArrayIndexOutOfBoundsExceptionClass } from "./javalang/ArrayIndexOutOfBoundsExceptionClass.ts";
import { NegativeArraySizeExceptionClass } from "./javalang/NegativeArraySizeExceptionClass.ts";
import { SupplierInterface, BiFunctionInterface, UnaryOperatorInterface, BinaryOperatorInterface, BiPredicateInterface, IntFunctionInterface, ToIntFunctionInterface, ToDoubleFunctionInterface, IntPredicateInterface, IntUnaryOperatorInterface, IntBinaryOperatorInterface, IntConsumerInterface } from "./functional/MoreFunctionalInterfaces.ts";
import { DoubleStreamClass, IntStreamClass, LongStreamClass } from "./collections/stream/PrimitiveStreamClass.ts";
import { CollectorCharacteristicsEnum, CollectorInterface, SystemCollectorClass, unmodifiableCollections } from "./collections/stream/CollectorInterface.ts";
import { CollectorsClass } from "./collections/stream/CollectorsClass.ts";
import { OptionalDoubleClass, OptionalIntClass, OptionalLongClass } from "./javalang/OptionalPrimitives.ts";
import { DoubleSummaryStatisticsClass, IntSummaryStatisticsClass, LongSummaryStatisticsClass } from "./javalang/SummaryStatistics.ts";
import { primitiveFunctionalInterfaces } from "./functional/PrimitiveFunctionalInterfaces.ts";
import { StringBuilderClass, StringBufferClass } from "./javalang/StringBuilderClass.ts";
import { ImmutableListClass, ImmutableMapClass, ImmutableSetClass } from "./collections/ImmutableCollections.ts";
import { MapEntryInterface } from "./collections/MapInterface.ts";
import { TreeMapClass } from "./collections/TreeMapClass.ts";
import { ArrayDequeClass } from "./collections/ArrayDequeClass.ts";

export class SystemModule extends JavaLibraryModule {

    public primitiveStringClass: Klass & LibraryKlassType = PrimitiveStringClass;

    constructor() {
        super();
        this.types.push(
            new BooleanPrimitiveType(this),
            new CharPrimitiveType(this),
            new BytePrimitiveType(this),
            new ShortPrimitiveType(this),
            new IntPrimitiveType(this),
            new LongPrimitiveType(this),
            new FloatPrimitiveType(this),
            new DoublePrimitiveType(this),
            new StringPrimitiveType(this),
            new VoidPrimitiveType(this),
            new NullType(this)
        )

        ColorClass._initPredefinedColors();

        // String.format/formatted delegate to StringFormatHelper; injected here to avoid an import cycle
        // ObjectClassStringClass -> Formatter -> exception classes -> ObjectClassStringClass
        StringClass.formatImplementation = StringFormatHelper.format;
        StringClass.methods = StringMethods;
        StringMethods.createIntStream = (values: number[]) => new IntStreamClass(values);
        StringMethods.createStringStream = (values: string[]) => new SystemStreamClass(values.map(v => new StringClass(v)));
        ListInterface.ofImplementation = ImmutableListClass.of;
        SetInterface.ofImplementation = ImmutableSetClass.of;
        SetInterface.copyOfImplementation = ImmutableSetClass.copyOf;
        MapInterface.ofImplementation = ImmutableMapClass.of;
        unmodifiableCollections.list = (elements) => new ImmutableListClass(elements);
        unmodifiableCollections.listCopyOf = ImmutableListClass.of;
        unmodifiableCollections.setCopyOf = ImmutableSetClass.copyOf;
        unmodifiableCollections.mapOf = ImmutableMapClass.of;

        this.classesInterfacesEnums.push(
            ComparableInterface, ComparatorInterface,

            ClassClass,
            ObjectClass, StringClass, EnumClass,                  // These two MUST come first!
            RecordClass,

            CloneableInterface,

            //additional system classes
            KeyClass, DateTimeFormatterClass, LocalDateTimeClass, DayOfWeekEnum, PositionClass, BigIntegerClass,
            ConsoleClass, Vector2Class, MathToolsClass, PrintStreamClass, SystemClass,
            GamepadClass, KeyListenerInterface, SystemToolsClass, InputClass, SoundClass, FilesClass,

            // Functional
            ConsumerInterface, BiConsumerInterface, FunctionInterface, PredicateInterface,
            SupplierInterface, BiFunctionInterface, UnaryOperatorInterface, BinaryOperatorInterface, BiPredicateInterface,
            IntFunctionInterface, ToIntFunctionInterface, ToDoubleFunctionInterface, IntPredicateInterface, IntUnaryOperatorInterface,
            IntBinaryOperatorInterface, IntConsumerInterface, ...primitiveFunctionalInterfaces,

            NumberClass, IntegerClass, LongClass, FloatClass, DoubleClass, ShortClass, ByteClass, BooleanClass, CharacterClass,  // boxed primitive types

            OptionalClass, StringBuilderClass, StringBufferClass, ObjectsClass,

            MathClass, RandomClass, DecimalFormatClass, PatternClass, MatcherClass, PatternSyntaxExceptionClass,
            ThrowableClass, ErrorClass, StackOverflowErrorClass, ExceptionClass, RuntimeExceptionClass, IllegalArgumentExceptionClass, IllegalFormatExceptionClass, NumberFormatExceptionClass, ArithmeticExceptionClass, NullPointerExceptionClass,
            ClassCastExceptionClass, IndexOutOfBoundsExceptionClass, StringIndexOutOfBoundsExceptionClass, IllegalMonitorStateExceptionClass,
            EmptyStackExceptionClass, IllegalStateExceptionClass, MatchExceptionClass,
            CloneNotSupportedExceptionClass, NoSuchElementExceptionClass, ConcurrentModificationExceptionClass, UnsupportedOperationExceptionClass, ArrayStoreExceptionClass,
            ArrayIndexOutOfBoundsExceptionClass, NegativeArraySizeExceptionClass,

            // Collections
            IteratorInterface, IterableInterface, CollectionInterface, ListInterface, ArrayListClass, CopyOnWriteArrayListClass,

            CollectionsClass,
            QueueInterface, DequeInterface, LinkedListClass, PriorityQueueClass,
            SetInterface, MapInterface, MapEntryInterface, HashMapClass, HashSetClass, TreeMapClass, ArrayDequeClass,
            VectorClass, StackClass,
            StreamInterface, SystemStreamClass, StreamBuilderInterface, SystemStreamBuilderClass,
            IntStreamClass, LongStreamClass, DoubleStreamClass,
            CollectorInterface, CollectorCharacteristicsEnum, SystemCollectorClass, CollectorsClass,
            OptionalIntClass, OptionalLongClass, OptionalDoubleClass,
            IntSummaryStatisticsClass, LongSummaryStatisticsClass, DoubleSummaryStatisticsClass,
            ArraysClass,

            // Thread
            RunnableInterface, ThreadClass, ThreadStateEnum, SemaphoreClass,

            // Timer
            TimerClass,

            // Assertions
            ExecutableInterface,
            AssertionsClass,

            // visual debugger (VisualDebugger.configure)
            VisualDebuggerClass,

            // HttpClient
            HttpHeaderClass,
            HttpRequestClass,
            HttpResponseClass,
            HttpClientClass,
            JsonElementClass,
            JsonParserClass,
            URLEncoderClass,


            // Graphics
            ColorClass, DirectionEnum, AlignmentEnum,
            MouseListenerInterface,
            Vector3Class, Line3Class,
            BaseWorldClass, WorldClass, ActorClass, ShapeClass, FilledShapeClass, RectangleClass,
            CollisionPairClass, GroupClass,
            ScaleModeEnum, RepeatTypeEnum, SpriteLibraryEnum, TileImageClass, SpriteClass, // Sprite
            CircleClass, EllipseClass, ArcClass, SectorClass,
            PolygonClass, TriangleClass, LineClass, BitmapClass, TextClass, RoundedRectangleClass,
            TurtleClass,
            MethodOfDestroyedGOExceptionClass,

            // Graphics 3D
            Material3dClass, BasicMaterial3dClass, LambertMaterial3dClass, PhongMaterial3dClass, PhysicallyBasedMaterial3dClass,
            World3dClass, Object3dClass, Group3dClass, Mesh3dClass, Box3dClass, Sphere3dClass, Icosahedron3dClass,
            Light3dClass, PointLight3dClass, DirectionalLight3dClass, AmbientLight3dClass,
            Matrix4Class, TextureEnum, Cone3dClass, Cylinder3dClass,
            Circle3dClass, Plane3dClass, Ring3dClass, Torus3dClass,
            Camera3dClass, PerspectiveCamera3dClass, OrthographicCamera3dClass, ArrayCamera3dClass,
            Sprite3dClass, Object3dBatchClass, BatchedObject3dClass,

            // Processing
            PAppletClass,

            // Java Kara
            JavaKaraWorldClass, JavaKaraClass,

            // Java Hamster
            JavaHamsterWorldClass, JavaHamsterClass,

            // Gui components
            ChangeListenerInterface, GuiComponentClass, GuiTextComponentClass, ButtonClass, CheckboxClass,
            RadioButtonClass, TextFieldClass,

            // Database

            // WebSocket
            WebSocketClass, WebSocketClientClass,

            // Robot
            RobotClass, RobotWorldClass,

            // MQTT
            MqttHandlerInterface,
            MqttClientClass,

        );

        this.setPackages();

    }

    /**
     * Packages of the system classes (robot and mqtt classes declare theirs in their declarations). Classes of the
     * real Java library get their real package.
     */
    private setPackages() {
        this.setPackage("java.lang",
            ObjectClass, StringClass, ClassClass, EnumClass, RecordClass, MatchExceptionClass, MathClass, SystemClass, ThreadClass, ThreadStateEnum,
            RunnableInterface, IterableInterface, ComparableInterface, CloneableInterface,
            NumberClass, IntegerClass, LongClass, FloatClass, DoubleClass, ShortClass, ByteClass, BooleanClass, CharacterClass,
            ThrowableClass, ExceptionClass, RuntimeExceptionClass, StackOverflowErrorClass, ArithmeticExceptionClass,
            ClassCastExceptionClass, CloneNotSupportedExceptionClass, IllegalArgumentExceptionClass,
            IllegalMonitorStateExceptionClass, IllegalStateExceptionClass, IndexOutOfBoundsExceptionClass,
            StringIndexOutOfBoundsExceptionClass, NullPointerExceptionClass, NumberFormatExceptionClass, UnsupportedOperationExceptionClass,
            ArrayStoreExceptionClass, ErrorClass, ArrayIndexOutOfBoundsExceptionClass, NegativeArraySizeExceptionClass,
            StringBuilderClass, StringBufferClass
        );
        this.setPackage("java.io", PrintStreamClass);
        this.setPackage("java.util",
            CollectionInterface, ListInterface, ArrayListClass, LinkedListClass, VectorClass, StackClass, QueueInterface,
            DequeInterface, PriorityQueueClass, SetInterface, HashSetClass, MapInterface, MapEntryInterface, HashMapClass, IteratorInterface,
            TreeMapClass, ArrayDequeClass,
            CollectionsClass, ArraysClass, ComparatorInterface, OptionalClass, OptionalIntClass, OptionalLongClass, OptionalDoubleClass,
            IntSummaryStatisticsClass, LongSummaryStatisticsClass, DoubleSummaryStatisticsClass, RandomClass, NoSuchElementExceptionClass, ObjectsClass,
            ConcurrentModificationExceptionClass, EmptyStackExceptionClass, IllegalFormatExceptionClass
        );
        this.setPackage("java.util.concurrent", CopyOnWriteArrayListClass, SemaphoreClass);
        this.setPackage("java.util.function", ConsumerInterface, BiConsumerInterface, FunctionInterface, PredicateInterface,
            SupplierInterface, BiFunctionInterface, UnaryOperatorInterface, BinaryOperatorInterface, BiPredicateInterface,
            IntFunctionInterface, ToIntFunctionInterface, ToDoubleFunctionInterface, IntPredicateInterface, IntUnaryOperatorInterface,
            IntBinaryOperatorInterface, IntConsumerInterface, ...primitiveFunctionalInterfaces);
        this.setPackage("java.util.stream", StreamInterface, SystemStreamClass, StreamBuilderInterface, SystemStreamBuilderClass,
            IntStreamClass, LongStreamClass, DoubleStreamClass,
            CollectorInterface, CollectorCharacteristicsEnum, SystemCollectorClass, CollectorsClass);
        this.setPackage("java.math", BigIntegerClass);
        this.setPackage("java.text", DecimalFormatClass);
        this.setPackage("java.util.regex", PatternClass, MatcherClass, PatternSyntaxExceptionClass);
        this.setPackage("java.time", LocalDateTimeClass, DayOfWeekEnum);
        this.setPackage("java.time.format", DateTimeFormatterClass);
        this.setPackage("java.net", URLEncoderClass);
        this.setPackage("java.net.http", HttpClientClass, HttpRequestClass, HttpResponseClass, HttpHeaderClass);
        this.setPackage("org.junit.jupiter.api", AssertionsClass);
        this.setPackage("org.junit.jupiter.api.function", ExecutableInterface);
        this.setPackage("system",
            ConsoleClass, FilesClass, GamepadClass, InputClass, KeyClass, KeyListenerInterface, MathToolsClass,
            SoundClass, SystemToolsClass, TimerClass, Vector2Class, VisualDebuggerClass
        );
        this.setPackage("network", WebSocketClass, WebSocketClientClass, JsonParserClass, JsonElementClass);
        this.setPackage("graphics2d",
            ColorClass, DirectionEnum, AlignmentEnum, MouseListenerInterface, PositionClass,
            BaseWorldClass, WorldClass, ActorClass, ShapeClass, FilledShapeClass, RectangleClass,
            CollisionPairClass, GroupClass,
            ScaleModeEnum, RepeatTypeEnum, SpriteLibraryEnum, TileImageClass, SpriteClass,
            CircleClass, EllipseClass, ArcClass, SectorClass,
            PolygonClass, TriangleClass, LineClass, BitmapClass, TextClass, RoundedRectangleClass,
            TurtleClass, MethodOfDestroyedGOExceptionClass
        );
        this.setPackage("graphics3d",
            Vector3Class, Line3Class,
            Material3dClass, BasicMaterial3dClass, LambertMaterial3dClass, PhongMaterial3dClass, PhysicallyBasedMaterial3dClass,
            World3dClass, Object3dClass, Group3dClass, Mesh3dClass, Box3dClass, Sphere3dClass, Icosahedron3dClass,
            Light3dClass, PointLight3dClass, DirectionalLight3dClass, AmbientLight3dClass,
            Matrix4Class, TextureEnum, Cone3dClass, Cylinder3dClass,
            Circle3dClass, Plane3dClass, Ring3dClass, Torus3dClass,
            Camera3dClass, PerspectiveCamera3dClass, OrthographicCamera3dClass, ArrayCamera3dClass,
            Sprite3dClass, Object3dBatchClass, BatchedObject3dClass
        );
        this.setPackage("processing.core", PAppletClass);
        this.setPackage("kara", JavaKaraWorldClass, JavaKaraClass);
        this.setPackage("hamster", JavaHamsterWorldClass, JavaHamsterClass);
        this.setPackage("gui",
            ChangeListenerInterface, GuiComponentClass, GuiTextComponentClass, ButtonClass, CheckboxClass,
            RadioButtonClass, TextFieldClass
        );
    }

    /**
     * All system packages are in the global namespace (backward compatibility: before packages were introduced,
     * all system classes were usable by their simple names).
     */
    getStandardImports(): string[][] {
        return this.importAllPackages();
    }

    getMainProgram(): Program | undefined {
        return undefined;
    }

    isReplModule(): boolean {
        return false;
    }

    getCodeFragments(): CodeFragment[] {
        return [];
    }

}