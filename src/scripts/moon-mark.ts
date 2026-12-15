// The two silhouettes are pairs of intersecting arcs. Distances use the
// 260-unit square of the reference mark. Sweep a rounded section between
// the arcs, tapering both depth and width to zero at their intersection.
const segments = 128;
const sides = 32;
const vertex = `#version 300 es
uniform float phase;
uniform vec2 tilt;
uniform bool innerMoon;
out vec3 position;
out vec3 normal;

mat3 rotateY(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c,0,-s, 0,1,0, s,0,c);
}
mat3 rotateZ(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c,s,0, -s,c,0, 0,0,1);
}

vec3 surface(float u, float v) {
  float radius = innerMoon ? 74.2 : 115.5;
  float hollow = innerMoon ? 65.35 : 101.28;
  float offset = innerMoon ? 20.15 : 15.78;
  float tip = acos((hollow*hollow-radius*radius-offset*offset)/(2.0*radius*offset));
  float a = u * tip;
  vec2 dir = vec2(sin(a), cos(a));
  float cut = sqrt(hollow*hollow - offset*offset*dir.x*dir.x) - offset*dir.y;
  float halfWidth = max(0.0, (radius-cut)*0.5);
  float r = radius - halfWidth*(1.0-cos(v));
  // Roll the crown of the polished section from one edge to the other.
  float ridge = sin(a*2.45 + (innerMoon ? .95 : -.3));
  float depth = halfWidth * (.73 + .12*sin(a*2.0)) * sin(v)
              * (1.0 + .43*ridge*cos(v));
  return vec3(dir*r,depth);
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
  vec3 centre = vec3(0, innerMoon ? -22.8 : 1.5, 0);
  // The inner moon turns around its own centre. At each quarter-turn
  // it leans into depth, keeping the open crescent readable in projection.
  mat3 spin = innerMoon ? rotateY(0.99*sin(phase)) * rotateZ(3.14159265-phase) : mat3(1);
  position = pose * (centre + spin*surface(u,v));
  normal = pose * spin * normalize(cross(across,tangent));
  float w = 1.0-position.z/940.0;
  gl_Position = vec4(position.xy/130.0, -position.z/200.0, w);
}`;

const fragment = `#version 300 es
precision highp float;
uniform float seconds;
in vec3 position;
in vec3 normal;
out vec4 colour;

// Reflected view ray against a rectangular studio light facing the mark.
// A soft penumbra rolls across the metal as its surface turns.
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
  vec3 view = normalize(vec3(0,0,940)-position);
  vec3 n = normalize(normal);
  vec3 ray = reflect(-view,n);
  float edge = pow(1.0-abs(dot(n,view)),5.0);
  vec3 metal = mix(vec3(.43,.56,.76),vec3(1),edge);
  float a = sin(seconds*.60);
  float b = cos(seconds*.43);
  vec3 key = vec3(-305.+210.*a,320.+60.*b,260.);
  vec3 rim = vec3(370.,120.+190.*b,40.+180.*a);
  vec3 light = vec3(.004,.005,.009) + vec3(.023,.037,.07)*max(ray.y,0.);
  light += vec3(2.65,4.1,6.)*panel(ray,key,vec2(205,38),-.57,55.);
  light += vec3(3.,3.6,4.)*panel(ray,key,vec2(183,10),-.57,15.);
  light += vec3(.12,.72,2.9)*panel(ray,rim,vec2(58,265),.35,83.);
  light += vec3(4.7,6.,8.4)*panel(ray,rim,vec2(12,218),.35,23.);
  light += vec3(.06,.51,2.8)*panel(ray,vec3(-340.,-82.,-190.),vec2(65,290),-.2,60.);
  light += vec3(1.85,1.65,1.5)*panel(ray,vec3(90.,-360.,130.),vec2(240,38),.3,58.);
  light += vec3(.4,.54,.92)*panel(ray,vec3(20.,250.,-350.),vec2(280,55),.12,70.);
  // A broad overhead diffuser and two narrow kickers keep the tapered
  // tips legible, even at the small footer size.
  light += vec3(.26,.45,.84)*panel(ray,key,vec2(226,92),-.57,155.);
  light += vec3(.3,.67,1.4)*panel(ray,vec3(-295.,70.+140.*a,190.),vec2(65,140),.4,85.);
  light += vec3(3.8,5.,6.)*panel(ray,vec3(-295.,70.+140.*a,190.),vec2(17,110),.4,40.);
  light += vec3(1.15,1.44,1.84)*panel(ray,vec3(216.,-220.,-150.),vec2(44,225),-.75,54.);
  light += vec3(.24,.52,.94)*edge;
  vec3 top = vec3(195.+160.*b,310.,220.);
  light += vec3(.95,1.1,1.45)*panel(ray,top,vec2(125,55),.82,112.);
  light += vec3(.23,.66,1.31)*panel(ray,rim,vec2(98,230),.35,140.);
  light += vec3(.3,.48,.91)*panel(ray,vec3(-230.,-210.,180.),vec2(180,47),.68,95.);
  vec3 linear = 1.45 * metal * light;
  colour = vec4(pow(linear/(linear+.56),vec3(1./2.2)),1);
}`;

export function createMoonRenderer(canvas: HTMLCanvasElement) {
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
  const time = gl.getUniformLocation(program, 'seconds');
  const phase = gl.getUniformLocation(program, 'phase');
  const tilt = gl.getUniformLocation(program, 'tilt');
  const inner = gl.getUniformLocation(program, 'innerMoon');

  return {
    draw(seconds: number, x: number, y: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(time, seconds);
      const turn = seconds * Math.PI / 8;
      gl.uniform1f(phase, turn - .58 * Math.sin(turn));
      gl.uniform2f(tilt, x * .24, y * .19);
      for (const moon of [0, 1]) {
        gl.uniform1i(inner, moon);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (sides + 1) * 2, segments);
      }
    },
    dispose() { gl.deleteProgram(program); },
  };
}
