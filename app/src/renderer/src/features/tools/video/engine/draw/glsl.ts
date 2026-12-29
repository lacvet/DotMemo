/** 그래픽 카드로 그리는 합성기의 셰이더. 텍스처의 첫 줄이 화면의 맨 위다 */
import { EDGE_FROM, GLOW_CUT, GLOW_LIGHT } from './shade'

const HEAD = '#version 300 es\nprecision highp float;\nin vec2 uv; out vec4 o;\n'
/** at: 그릴 자리(0..1). flip: 캔버스는 아래가 첫 줄이라 뒤집는다 */
export const VERTEX = `#version 300 es
uniform vec4 at; uniform float flip; out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1), q = at.xy + p * at.zw;
  uv = p; gl_Position = vec4(q.x * 2. - 1., (q.y * 2. - 1.) * flip, 0, 1);
}`
/** 둥근 상자의 바깥까지의 거리. p는 상자의 가운데에서 잰 것이다 */
const ROUND = 'float far(vec2 p, vec2 h, float r) { vec2 d = abs(p) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }\n'
/** 색 고치기는 CSS의 brightness, contrast, saturate, grayscale, sepia와 같은 셈이다. 2D와 같은 색이 나온다 */
export const PICTURE = `${HEAD}${ROUND}uniform sampler2D tex; uniform float alpha, shaded, radius; uniform vec3 look, warm; uniform vec2 tone, size;
void main() {
  vec4 c = texture(tex, uv);
  if (shaded > 0.) {
    vec3 v = clamp(c.rgb / max(c.a, .0001) * look.x, 0., 1.);
    v = clamp((v - .5) * look.y + .5, 0., 1.);
    v = clamp(mix(vec3(dot(v, vec3(.213, .715, .072))), v, look.z), 0., 1.);
    v = mix(v, vec3(dot(v, vec3(.2126, .7152, .0722))), tone.x);
    v = mix(v, min(vec3(dot(v, vec3(.393, .769, .189)), dot(v, vec3(.349, .686, .168)), dot(v, vec3(.272, .534, .131))), 1.), tone.y);
    c.rgb = v * warm * c.a;
  }
  float a = radius > 0. ? clamp(.5 - far((uv - .5) * size, size / 2., radius), 0., 1.) : 1.;
  o = c * alpha * a;
}`
/** 번진 둥근 상자. 곧은 변에서는 가우스 흐림과 같다 */
export const SHADOW = `${HEAD}${ROUND}uniform vec2 size; uniform float radius, sigma, alpha;
void main() {
  float x = far((uv - .5) * (size + sigma * 6.), size / 2., max(radius, sigma)) / sigma;
  float a = 1. / (1. + exp(1.7 * x)); o = vec4(0, 0, 0, a * alpha);
}`
/** 가리기까지 마친 화면에 거는 효과. tex는 그 화면을 떼어 단계마다 절반으로 줄여 둔 것이다 */
export const FINISH = `${HEAD}uniform sampler2D tex; uniform vec2 size, move; uniform float zoom, split, sharp, glow, sigma, dim;
vec3 at(vec2 p) { return textureLod(tex, p, 0.).rgb; }
vec3 bent(vec2 p) { return split > 0. ? vec3(at(p - vec2(split, 0)).r, at(p).g, at(p + vec2(split, 0)).b) : at(p); }
void main() {
  vec2 p = (uv - .5 - move) / zoom + .5, d = 1. / size; vec3 c = bent(p);
  if (sharp > 0.) c = clamp(c + sharp * (4. * c - bent(p + vec2(d.x, 0)) - bent(p - vec2(d.x, 0)) - bent(p + vec2(0, d.y)) - bent(p - vec2(0, d.y))), 0., 1.);
  if (glow > 0.) {
    float lod = max(0., log2(sigma / 1.6)), one = exp2(lod), s = sigma / one, w = 0.; vec3 all = vec3(0);
    for (int y = -4; y <= 4; y++) for (int x = -4; x <= 4; x++) {
      float k = exp(-float(x * x + y * y) / (2. * s * s)); all += textureLod(tex, p + vec2(x, y) * one * d, lod).rgb * k; w += k;
    }
    vec3 b = clamp((all / w - .5) * ${GLOW_CUT} + .5, 0., 1.) * ${GLOW_LIGHT}; c += glow * b * (1. - c);
  }
  float r = length((uv - .5) * 2.) / sqrt(2.);
  o = vec4(c * (1. - dim * smoothstep(${EDGE_FROM}, 1., r)), 1);
}`
export const FILL = `${HEAD}uniform vec4 color; void main() { o = vec4(color.rgb * color.a, color.a); }`
/** 줄여 둔 그림(밉맵)에서 읽어 적은 횟수로 넓게 흐린다. 떼어 낸 그림 안에서만 읽어 바깥이 섞이지 않는다 */
export const BLUR = `${HEAD}uniform sampler2D tex; uniform float sigma; uniform vec2 size;
void main() {
  float lod = max(0., log2(sigma / 2.)), one = exp2(lod), s = sigma / one; vec4 all = vec4(0); float w = 0.;
  for (int y = -5; y <= 5; y++) for (int x = -5; x <= 5; x++) {
    float k = exp(-float(x * x + y * y) / (2. * s * s));
    all += textureLod(tex, uv + vec2(x, y) * one / size, lod) * k; w += k;
  }
  o = all / w;
}`
export const MOSAIC = `${HEAD}uniform sampler2D tex; uniform vec2 cells; uniform float lod;
void main() { o = textureLod(tex, (floor(uv * cells) + .5) / cells, lod); }`
export const SPOT = `${HEAD}${ROUND}uniform vec4 box; uniform vec2 size; uniform float radius, alpha;
void main() {
  vec2 h = box.zw / 2.;
  float a = clamp(far(uv * size - box.xy - h, h, radius) + .5, 0., 1.) * .62 * alpha; o = vec4(vec3(12, 12, 24) / 255. * a, a);
}`
export const turning = (body: string): string => `${HEAD}uniform sampler2D a, b; uniform float k, ratio;
float ease(float x) { return x * x * (3. - 2. * x); }
vec4 was(vec2 p) { return texture(a, p); } vec4 now(vec2 p) { return texture(b, p); }
vec4 mixed(vec2 p) { ${body} }
void main() { o = mixed(uv); }`
