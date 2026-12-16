// Radii and widths use pixels from the original 760px studio mark.
// A smooth section closes to a point at each end of the two crescents.
const segments = 160;
const sides = 48;
const vertex = `#version 300 es
uniform float phase;
uniform vec2 tilt;
uniform bool innerMoon;
out vec3 position;
out vec3 normal;
out vec2 finishUV;
out float face;

mat3 rotateY(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c,0,-s, 0,1,0, s,0,c);
}
mat3 rotateZ(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c,s,0, -s,c,0, 0,0,1);
}

vec3 surface(float u, float v) {
  float radius = innerMoon ? 218.5 : 338.;
  float a = u * radians(innerMoon ? 123.35 : 155.8);
  vec2 dir = vec2(sin(a), cos(a));
  // Fit the widths measured along the artwork at 10-degree intervals.
  // The outer band stays wide around the shoulders, then narrows at the tips.
  // Multiplying by (1-t) also tapers the depth, avoiding a blunt end cap.
  float t = u*u;
  float band = innerMoon
    ? 91.7 + t*(13.6 + t*(-69.7 + 41.5*t))
    : 89.2 + t*(32.7 + t*(-186.9 + 154.6*t));
  float halfWidth = .5 * (1.-t) * band;
  float r = radius - halfWidth*(1.0-cos(v));
  // Roll the crown of the polished section from one edge to the other.
  float ridge = sin(a*2.45 + (innerMoon ? .95 : -.3));
  float depth = halfWidth * (.73 + .12*sin(a*2.0)) * sin(v)
              * (1.0 + .43*ridge*cos(v));
  return vec3(dir*r,depth) * (260./760.);
}

void main() {
  // One triangle strip per longitudinal interval, closed around its section.
  float u = 2.0 * float(gl_InstanceID + gl_VertexID % 2) / float(${segments}) - 1.0;
  float v = 6.2831853 * float(gl_VertexID / 2) / float(${sides});
  float m = clamp(u,-0.999,0.999);
  vec3 tangent = surface(m+.0008,v) - surface(m-.0008,v);
  vec3 across = surface(m,v+.008) - surface(m,v-.008);
  mat3 pose = rotateY(tilt.x);
  float c = cos(tilt.y), s = sin(tilt.y);
  pose = mat3(1,0,0, 0,c,s, 0,-s,c) * pose;
  vec3 centre = (innerMoon ? vec3(1,-68,0) : vec3(0,3,0)) * (260./760.);
  // The inner moon turns around its own centre. At each quarter-turn
  // it leans into depth, keeping the open crescent readable in projection.
  mat3 spin = innerMoon ? rotateY(0.99*sin(phase)) * rotateZ(3.14159265-phase) : mat3(1);
  vec3 local = surface(u,v);
  // Project the two halves of the original artwork onto the resting
  // crescents. The finish stays attached to each mesh as it turns.
  vec2 rest = centre.xy + (innerMoon ? -local.xy : local.xy);
  face = sin(v);
  finishUV = .5 + rest*vec2(1,-1)/260.;
  position = pose * (centre + spin*local);
  normal = pose * spin * normalize(cross(across,tangent));
  // Orthographic projection keeps the logo true to the source head-on.
  gl_Position = vec4(position.xy/130.0, -position.z/200.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
uniform float seconds;
uniform float eclipse;
in vec3 position;
in vec3 normal;
in vec2 finishUV;
in float face;
uniform sampler2D finishMap;
out vec4 colour;

// Reflected view ray against a rectangular studio light facing the mark.
// A soft penumbra rolls across the glass as its surface turns.
float panel(vec3 ray, vec3 centre, vec2 size, float roll, float blur) {
  vec3 axis = normalize(centre);
  float facing = dot(ray,axis);
  if (facing <= 0.001) return 0.0;
  vec3 hit = position + ray * (dot(centre-position,axis)/facing) - centre;
  vec3 right = normalize(cross(vec3(0,1,0),axis));
  vec2 p = vec2(dot(hit,right), dot(hit,cross(axis,right)));
  float c = cos(roll), s = sin(roll);
  vec2 d = abs(mat2(c,s,-s,c)*p)-size;
  return 1.0-smoothstep(-blur,blur,max(d.x,d.y));
}

void main() {
  vec3 view = vec3(0,0,1);
  vec3 n = normalize(normal);
  vec3 ray = reflect(-view,n);
  // Preserve the ink-black faces and silver facets of the studio mark.
  // The polished surface picks up narrow moving strips of reflected light.
  vec3 finish = texture(finishMap,finishUV).rgb;
  // Violet replaces the blue in the original texture, leaving neutral facets intact.
  float blue = max(0., finish.b - finish.r);
  finish.r += .56 * blue;
  finish.g = max(0., finish.g - .18 * blue);
  float side = 1.-smoothstep(-.03,.42,face);
  finish *= 1.-.75*side;
  float a = sin(seconds*.65);
  float b = cos(seconds*.42);
  float fresnel = pow(1.0-clamp(dot(n,view),0.,1.),3.);
  vec3 key = vec3(-280.+250.*a,320.+60.*b,260.);
  vec3 rim = vec3(370.,40.+230.*b,40.+180.*a);
  vec3 light = vec3(.77,.57,1.) * panel(ray,key,vec2(145,27),-.57,58.);
  light += vec3(.63,.36,1.) * panel(ray,rim,vec2(30,184),.35,47.);
  light += vec3(.95,.88,1.) * panel(ray,vec3(175.*b,-340.,180.),vec2(127,23),.32,46.);
  light += vec3(.73,.49,1.) * fresnel;
  float gleam = .5 + .5*cos(atan(position.y,position.x)*3. - seconds*1.3);
  vec3 bevel = vec3(.61,.32,1.) * (.13 + .68*gleam) * side;
  float glint = pow(gleam,5.) * pow(1.-clamp(dot(n,view),0.,1.),1.6);
  bevel += vec3(1.08,.92,1.25)*glint;
  vec3 body = finish * (.83+.28*gleam);
  vec3 reflection = light * (.21+.41*finish+.38*fresnel+.28*side) + bevel;
  vec3 result = body + reflection;
  if (eclipse < 1.) {
    float shade = sin(eclipse * 3.14159265);
    float angle = atan(position.x, position.y) - 6.2831853 * eclipse;
    float sweep = pow(max(0., cos(angle)), 13.);
    result *= 1. - .92 * shade;
    result += shade * (sweep * (.54 + fresnel) + .38 * fresnel) * vec3(.77, .52, 1.);
  }
  colour = vec4(result, 1);
}`;

export function createMoonRenderer(canvas: HTMLCanvasElement, artwork: HTMLImageElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: true, antialias: true, powerPreference: 'low-power',
  });
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) { gl.deleteProgram(program); return; }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Moon renderer', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const texture = gl.createTexture();
  if (!texture) { gl.deleteProgram(program); return; }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, artwork);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  // Keep the narrow bands distinct on the foreshortened side of the moon.
  gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 2.5);
  gl.uniform1i(gl.getUniformLocation(program, 'finishMap'), 0);
  const eclipse = gl.getUniformLocation(program, 'eclipse');
  const time = gl.getUniformLocation(program, 'seconds');
  const phase = gl.getUniformLocation(program, 'phase');
  const tilt = gl.getUniformLocation(program, 'tilt');
  const inner = gl.getUniformLocation(program, 'innerMoon');

  return {
    draw(seconds: number, x: number, y: number, offset = 0, flip = 0, sweep = 1) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(time, seconds);
      gl.uniform1f(eclipse, sweep);
      const turn = seconds * Math.PI / 8;
      gl.uniform1f(phase, turn - .58 * Math.sin(turn) + offset);
      gl.uniform2f(tilt, x * .24 + flip, y * .19);
      for (const moon of [0, 1]) {
        gl.uniform1i(inner, moon);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (sides + 1) * 2, segments);
      }
    },
    dispose() { gl.deleteTexture(texture); gl.deleteProgram(program); },
  };
}
