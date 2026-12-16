// Stand-ins for DOM and graphics packages (pixi.js, three, p5, monaco-editor, jquery,
// howler, mqtt, upng-js, drag-drop-touch) in the headless build. Module top-level code
// of the runtime library reads these names when it loads, so every name is a stand-in
// that can be called, constructed, extended, read and converted to a number. Nothing
// here is used by a Java compile or run.

function standIn(name: string): any {
    return new Proxy(function () {}, {
        get(_t, prop) {
            if (prop === Symbol.toPrimitive) return () => 0;
            if (prop === "then") return undefined;
            if (prop === Symbol.iterator) return function* () {};
            return standIn(name + "." + String(prop));
        },
        set() {
            return true;
        },
        apply() {
            return standIn(name + "()");
        },
        construct() {
            return standIn(name + "()") as object;
        }
    });
}

export const AmbientLight = standIn("AmbientLight");
export const Application = standIn("Application");
export const ArrayCamera = standIn("ArrayCamera");
export const ArrowHelper = standIn("ArrowHelper");
export const Assets = standIn("Assets");
export const BackSide = standIn("BackSide");
export const BatchedMesh = standIn("BatchedMesh");
export const Bounds = standIn("Bounds");
export const Box2 = standIn("Box2");
export const BoxGeometry = standIn("BoxGeometry");
export const BufferAttribute = standIn("BufferAttribute");
export const BufferGeometry = standIn("BufferGeometry");
export const BufferImageSource = standIn("BufferImageSource");
export const Camera = standIn("Camera");
export const CanvasTextMetrics = standIn("CanvasTextMetrics");
export const Circle = standIn("Circle");
export const CircleGeometry = standIn("CircleGeometry");
export const Color = standIn("Color");
export const ConeGeometry = standIn("ConeGeometry");
export const Container = standIn("Container");
export const CylinderGeometry = standIn("CylinderGeometry");
export const DataTexture = standIn("DataTexture");
export const DirectionalLight = standIn("DirectionalLight");
export const DoubleSide = standIn("DoubleSide");
export const Filter = standIn("Filter");
export const FilterSystem = standIn("FilterSystem");
export const Float32BufferAttribute = standIn("Float32BufferAttribute");
export const FrontSide = standIn("FrontSide");
export const Frontside = standIn("Frontside");
export const GLTF = standIn("GLTF");
export const GLTFLoader = standIn("GLTFLoader");
export const Geometry = standIn("Geometry");
export const GlProgram = standIn("GlProgram");
export const Graphics = standIn("Graphics");
export const Group = standIn("Group");
export const Howl = standIn("Howl");
export const Howler = standIn("Howler");
export const IPosition = standIn("IPosition");
export const IRange = standIn("IRange");
export const IcosahedronGeometry = standIn("IcosahedronGeometry");
export const InstancedBufferGeometry = standIn("InstancedBufferGeometry");
export const InstancedInterleavedBuffer = standIn("InstancedInterleavedBuffer");
export const InterleavedBufferAttribute = standIn("InterleavedBufferAttribute");
export const Light = standIn("Light");
export const Line3 = standIn("Line3");
export const MIPMAP_MODES = standIn("MIPMAP_MODES");
export const Marker = standIn("Marker");
export const MarkerSeverity = standIn("MarkerSeverity");
export const Material = standIn("Material");
export const Matrix = standIn("Matrix");
export const Matrix4 = standIn("Matrix4");
export const Mesh = standIn("Mesh");
export const MeshBasicMaterial = standIn("MeshBasicMaterial");
export const MeshLambertMaterial = standIn("MeshLambertMaterial");
export const MeshPhongMaterial = standIn("MeshPhongMaterial");
export const MeshPhysicalMaterial = standIn("MeshPhysicalMaterial");
export const MeshStandardMaterial = standIn("MeshStandardMaterial");
export const NearestFilter = standIn("NearestFilter");
export const NineSliceSprite = standIn("NineSliceSprite");
export const Object3D = standIn("Object3D");
export const Object3DEventMap = standIn("Object3DEventMap");
export const OrbitControls = standIn("OrbitControls");
export const OrthographicCamera = standIn("OrthographicCamera");
export const PerspectiveCamera = standIn("PerspectiveCamera");
export const PlaneGeometry = standIn("PlaneGeometry");
export const Point = standIn("Point");
export const PointLight = standIn("PointLight");
export const Position = standIn("Position");
export const RGBAFormat = standIn("RGBAFormat");
export const RawShaderMaterial = standIn("RawShaderMaterial");
export const Raycaster = standIn("Raycaster");
export const Rectangle = standIn("Rectangle");
export const RenderSurface = standIn("RenderSurface");
export const RenderTexture = standIn("RenderTexture");
export const Renderer = standIn("Renderer");
export const RepeatWrapping = standIn("RepeatWrapping");
export const RingGeometry = standIn("RingGeometry");
export const SCALE_MODE = standIn("SCALE_MODE");
export const SCALE_MODES = standIn("SCALE_MODES");
export const SRGBColorSpace = standIn("SRGBColorSpace");
export const Scene = standIn("Scene");
export const Shader = standIn("Shader");
export const ShaderMaterial = standIn("ShaderMaterial");
export const Side = standIn("Side");
export const SphereGeometry = standIn("SphereGeometry");
export const Sprite = standIn("Sprite");
export const SpriteMaterial = standIn("SpriteMaterial");
export const Spritesheet = standIn("Spritesheet");
export const Text = standIn("Text");
export const TextStyle = standIn("TextStyle");
export const Texture = standIn("Texture");
export const TextureLoader = standIn("TextureLoader");
export const TextureSource = standIn("TextureSource");
export const TextureSourceOptions = standIn("TextureSourceOptions");
export const Ticker = standIn("Ticker");
export const TilingSprite = standIn("TilingSprite");
export const TorusGeometry = standIn("TorusGeometry");
export const UPDATE_PRIORITY = standIn("UPDATE_PRIORITY");
export const UniformGroup = standIn("UniformGroup");
export const UnsignedByteType = standIn("UnsignedByteType");
export const Uri = standIn("Uri");
export const Vector2 = standIn("Vector2");
export const Vector3 = standIn("Vector3");
export const Vector4 = standIn("Vector4");
export const WebGLRenderTarget = standIn("WebGLRenderTarget");
export const WebGLRenderer = standIn("WebGLRenderer");
export const editor = standIn("editor");
export const enableDragDropTouch = standIn("enableDragDropTouch");
export const encode = standIn("encode");
export const languages = standIn("languages");
export const setModel = standIn("setModel");
export const updateWorldTransform = standIn("updateWorldTransform");

export default standIn("default");
