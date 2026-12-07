const VERTEX = `#version 300 es
out vec2 uv;
void main() {
  // one triangle covering the whole canvas; y flipped (row 0 of the image is at the top)
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D image;
uniform ivec4 order; // position of R, G, B, A inside the texel (A < 0: opaque)
in vec2 uv;
out vec4 color;
void main() {
  vec4 t = texture(image, uv);
  float c[4] = float[4](t.r, t.g, t.b, t.a);
  color = vec4(c[order.x], c[order.y], c[order.z], order.w < 0 ? 1.0 : c[order.w]);
}`;

/**
 * Turns the pixels of pygame's display surface into an ImageBitmap (python engine, web worker).
 *
 * The raw pixel data is uploaded as WebGL texture without conversion; the shader sorts the color channels (pygame's
 * display surface usually stores R, G, B, X or B, G, R, X). Compared to pygame.image.tobytes() + putImageData this
 * saves two of three copies per frame.
 */
export class GlPresenter {

    #width = 0;
    #height = 0;
    readonly #order: WebGLUniformLocation;

    private constructor(readonly canvas: OffscreenCanvas, private readonly gl: WebGL2RenderingContext) {
        const program = gl.createProgram()!;
        for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
            const shader = gl.createShader(type)!;
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader error");
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "program error");
        gl.useProgram(program);
        this.#order = gl.getUniformLocation(program, "order")!;
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    }

    /**
     * @returns null if the browser doesn't support WebGL 2 in web workers
     */
    static create(): GlPresenter | null {
        try {
            const canvas = new OffscreenCanvas(1, 1);
            const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
            return gl ? new GlPresenter(canvas, gl) : null;
        } catch {
            return null;
        }
    }

    /**
     * @param pixels raw pixel data: 4 bytes per pixel, pitch bytes per row
     * @param order position of R, G, B and A inside the 4 bytes (A = -1: no alpha channel)
     */
    draw(width: number, height: number, pitch: number, order: [number, number, number, number], pixels: Uint8Array): ImageBitmap {
        const gl = this.gl;
        if (this.canvas.width != width || this.canvas.height != height) {
            this.canvas.width = width;
            this.canvas.height = height;
        }
        gl.viewport(0, 0, width, height);
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, pitch / 4);
        if (width != this.#width || height != this.#height) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            this.#width = width;
            this.#height = height;
        } else {
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        }
        gl.uniform4i(this.#order, ...order);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return this.canvas.transferToImageBitmap();
    }

    /**
     * Frees the WebGL context and its graphics memory right away (not only at the next garbage collection).
     * ImageBitmaps drawn before stay valid. The presenter can't draw afterwards.
     */
    release() {
        this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
}
