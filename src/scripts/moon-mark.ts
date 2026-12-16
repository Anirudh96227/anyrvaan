import { cuts, isCut } from './eclipse-studies';
import type { Reveal, Study } from './mark-reveals';

// Radii and widths use pixels from the original 760px studio mark.
// A smooth section closes to a point at each end of the two crescents.
const segments = 160;
const sides = 48;
const vertex = `#version 300 es
uniform float phase;
uniform float twin;
uniform float formation;
uniform highp int reveal;
uniform highp int study;
out float age;
uniform vec2 tilt;
uniform float hero;
out vec3 glass;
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

// Measure time from the moment the electrical front reaches this section.
float localAge(float u) {
  if (reveal == 1) {
    if (!innerMoon) return formation - (1.14 + .48 * abs(u));
    float t = formation - 2.32;
    if (study >= 14) {
      // Meet each plant at its roots, at the tips or along the whole rim.
      if (study == 24) return t - 3.38 - .51 * abs(u);
      if (study == 17 || study == 19) return t - 1.22 - .63 * (1. - abs(u));
      if (study == 16 || study == 23) return t - 1.37 + .26 * u;
      if (study == 21 || study == 22) return t - 1.32 - .57 * abs(u);
      return t - .97 - .93 * abs(u);
    }
    if (study == 4) return t - .13 - .25 * abs(u);
    if (study == 5) return t - 1.25 - .38 * abs(u);
    if (study == 6) return t - .94 - .36 * (1. - abs(u));
    if (study == 7) return t - 1.47;
    if (study == 8) return t - 1.31;
    if (study == 9) return t - 1.08 - .48 * abs(u);
    if (study == 10) return t - 1.12 - .51 * (1. - abs(u));
    if (study == 11) return t - .81 - .93 * abs(u);
    if (study == 12) return t - .68 - .545 * (1. - u);
    if (study == 13) return t - 1.49;
    if (study == 1) return formation - (2.55 + .42 * (1. - abs(u)));
    if (study == 2) return formation - (3.29 + 1.16 * abs(u));
    return formation - (2.32 + .56 * abs(u));
  }
  if (reveal == 2) return formation - (1.05 + (innerMoon ? .76 : 0.) + .88 * (1. + (innerMoon ? -u : u)));
  return formation - (innerMoon ? 2.10 + (1. - abs(u)) * 1.42 : .64 + abs(u) * 1.96);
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
  // Grow the cross-section from a narrow hot thread into the full glass band.
  float solid = smoothstep(.0, .46, localAge(u));
  float thickness = .09 + .91 * solid;
  if (reveal == 1 && !innerMoon) {
    float opening = smoothstep(1.28, 2.78, formation);
    float arc = u * mix(3.14159265, radians(155.8), opening);
    dir = vec2(sin(arc), cos(arc));
    thickness *= opening;
    radius = mix(295.3 + halfWidth, radius, opening);
  }
  float r = radius - halfWidth * (1. - thickness * cos(v))
            + (reveal == 0 ? 1. - solid : 0.) * (1.53 * sin(u * 119.) + .9 * sin(u * 231.));
  // Roll the crown of the polished section from one edge to the other.
  float ridge = sin(a*2.45 + (innerMoon ? .95 : -.3));
  float depth = thickness * halfWidth * (.73 + .12*sin(a*2.0)) * sin(v)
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
  // The two reflections meet on the same centreline as the finished mark.
  float separation = study == 3 ? 1. - smoothstep(2.94, 3.98, formation) : 0.;
  if (innerMoon) centre += vec3(twin * 39., 14., -21.) * separation;
  // The hero turns only around the inner crescent's vertical centreline.
  // The constant half-turn orients the mesh with its tips pointing up.
  mat3 spin = mat3(1);
  if (innerMoon) {
    spin = hero > .5
      ? rotateY(phase * twin) * rotateZ(3.14159265)
      : rotateY(.99 * sin(phase)) * rotateZ(3.14159265 - phase);
  }
  age = localAge(u);
  glass = vec3(u, cos(v), sin(v));
  vec3 local = surface(u,v);
  // Project the two halves of the original artwork onto the resting
  // crescents. The finish stays attached to each mesh as it turns.
  vec2 rest = innerMoon ? vec2(1., -68.) * (260./760.) - local.xy : centre.xy + local.xy;
  face = sin(v);
  finishUV = .5 + rest*vec2(1,-1)/260.;
  vec3 turned = spin * local;
  if (innerMoon) {
    if (study == 1) {
      // Widen the hairline reflection into the real cross-section.
      float spread = mix(.025, 1., smoothstep(2.77, 3.76, formation));
      turned.x *= spread;
    } else if (study == 2) {
      // The bead displaces the glass, then the cross section springs back.
      float a = max(0., age);
      turned.y += 9. * sin(a * 10.) * exp(-a * 4.8);
    }
    float t = formation - 2.32;
    if (study == 4) {
      // Split the 160 instanced strips into 20 independent floating facets.
      float shard = floor(float(gl_InstanceID) / 8.);
      float scatter = 1. - smoothstep(.32 + .36 * abs(u), 1.36 + .45 * abs(u), t);
      float a = shard * 2.39996;
      turned += scatter * vec3(32. * cos(a), 36. * sin(a) + 24., 72. * sin(4. * a));
      turned *= 1. - .19 * scatter;
    } else if (study == 6 || study == 9) {
      float release = study == 6 ? 1.02 : .88;
      float landing = study == 6 ? 1.71 : 1.82;
      float lock = smoothstep(release, landing, t);
      float y = study == 6 ? 25. : 11. + 12. * sin(u * 56. + 7. * t);
      turned.y = mix(y + turned.y * .06, turned.y, lock);
      if (study == 6) turned.y -= 10. * sin(12. * max(0., t - landing)) * exp(-5. * max(0., t - landing));
    } else if (study == 7) {
      // Start at the closing lid, bending down before the tips lift away.
      float fold = smoothstep(1.48, 2.04, t);
      turned.x = mix(-72. * u, turned.x, fold);
      turned.y = mix(-20. + .06 * turned.y, turned.y, fold);
    } else if (study == 13) {
      // The two ends are the two sides of the crossing in the light trace.
      float a = -3.14159265 * u;
      float z = 1. + .2 * cos(a + 3. * t);
      vec2 loopXY = vec2(67. * sin(a), -31. * sin(2. * a + .41 * sin(4. * t))) * z;
      turned.xy = mix(loopXY + vec2(0., 6.), turned.xy, smoothstep(.82, 2.04, t));
    } else if (study == 8) {
      float fall = 1. - smoothstep(1.31, 2.12, t);
      turned *= 1. - fall;
      turned.z -= 140. * fall;
    } else if (study >= 14) {
      float sway = 1. - smoothstep(1.23, 2.34, t);
      float rhythm = float(study - 14) * .37;
      turned.x += 5. * sway * sin(5. * t + 6. * u + rhythm);
      turned.y += 3. * sway * sin(6. * t + u * 3.);
    } else if (study == 11) {
      turned.x += 9. * sin(7. * t + 9. * u) * (1. - smoothstep(.91, 2.1, t));
    }
    turned *= 1. - .46 * separation;
  }
  position = pose * (centre + turned);
  normal = pose * spin * normalize(cross(across,tangent));
  // A small amount of perspective brings the turning edge towards the viewer.
  gl_Position = vec4(position.xy/130.0, -position.z/200.0, 1. - hero * position.z/550.);
}`;

const fragment = `#version 300 es
precision highp float;
uniform float seconds;
uniform float hero;
uniform float energy;
uniform bool innerMoon;
uniform vec3 storm;
uniform highp int reveal;
uniform highp int study;
in vec3 glass;
in float age;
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

// A filament branches through the glass in the crescent's own coordinates.
// Its bright front travels faster than the diffuse afterglow fades.
float noise1(float x) {
  float i = floor(x);
  vec2 p = fract(vec2(i, i + 1.) * .1031);
  p *= p + 33.33;
  p = fract(p * (p + p));
  return mix(p.x, p.y, fract(x)) * 2. - 1.;
}
float fracture(float x) {
  return .37 * noise1(13. * x) + .20 * noise1(36. * x) +
         .095 * noise1(81. * x) + .054 * noise1(176. * x);
}
vec3 discharge(vec3 n) {
  float age = storm.x - (innerMoon ? .31 : 0.);
  if (age < 0. || age > 1.94) return vec3(0.);
  float u = storm.z * (innerMoon ? -1. : 1.) * glass.x * .5 + .5;
  float head = age * 1.05 - .08;
  float distance = head - u;
  if (distance < -.19 || distance > .90) return vec3(0.);
  float seed = mod(storm.y, 29.) * 2.34 + (innerMoon ? 2.2 : 0.);
  float x = u + seed;
  // Refract the channels slightly behind the polished face as it turns.
  float y = glass.y + .16 * (n.x - n.y);
  float centre = fracture(x) + .048 * noise1(x * 47. + age * 4.);
  float d = abs(y - centre);
  float width = clamp(fwidth(y), .026, .18);
  float core = 1. - smoothstep(.012, width + .036, d);
  float haze = exp(-d * 4.6);
  float cell = fract(x * 6.);
  float split = abs(y - centre - cell * (.64 + .38 * noise1(x * 54.)));
  float branch = (1. - smoothstep(.015, width * .8 + .032, split)) * (1. - cell);
  float pulse = smoothstep(-.18, .015, distance) * (1. - smoothstep(.0, .65, distance));
  float front = exp(-abs(distance) * 9.);
  float edge = smoothstep(.0, .38, abs(glass.z)) * smoothstep(.0, .11, 1. - abs(glass.x));
  vec3 glow = vec3(.46, .12, 1.) * (haze * .74 + front * .22);
  vec3 bolt = vec3(.93, .78, 1.) * (core + .63 * branch);
  return edge * pulse * (.55 + .66 * energy) * (glow + bolt);
}

void main() {
  if (age < 0.) discard;
  vec3 view = normalize(vec3(0,0,550) - hero * position);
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
  float orbit = atan(position.y, position.x) - seconds * .68;
  float incidence = max(0., cos(orbit + 1.3 * sin(seconds)));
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
  if (hero > .5) {
    // Keep the blacks deep and roll off the hottest moving highlights.
    vec3 softbox = vec3(.55,.35,.92) * pow(incidence, 4.) * (.08 + .28 * energy);
    result = .86 * body + .70 * reflection + softbox * (.32 + fresnel);
    // The original lightning remains touch-responsive in each study.
    if (reveal == 0 || storm.y > 0.) result += discharge(n);
    if (reveal == 1) {
      float sun = seconds * .72 - 2.96;
      float rimLight = pow(max(0., cos(orbit + seconds * .68 - sun)), 17.);
      result += vec3(.96,.76,1.) * rimLight * (.13 + .67 * fresnel);
      if (innerMoon) {
        float sweep = glass.x - .92 * sin(seconds * .71);
        if (study == 1) {
          result += vec3(.55,.40,.79) * exp(-24. * sweep * sweep) * (.17 + .55 * fresnel);
        } else if (study == 2) {
          float ripples = pow(.5 + .5 * cos(22. * abs(glass.x) - 3.2 * seconds), 5.);
          result += vec3(.46,.4,.81) * ripples * (.06 + .62 * exp(-max(age, 0.) * 1.9));
        } else {
          float wave = abs(glass.x) - abs(sin(.87 * seconds));
          float echoes = exp(-45. * wave * wave);
          result += vec3(.6,.37,.85) * echoes * (.13 + .54 * fresnel);
        }
      }
    } else if (reveal == 2) {
      float fibre = sin(8. * glass.x + seconds * 1.45 + 3. * glass.y);
      float sheen = pow(.5 + .5 * fibre, 8.);
      result += vec3(.55,.35,1.) * sheen * (.10 + energy * .27);
    }
    if (age < 1.05) {
      float trail = 1. - smoothstep(.03, 1.05, age);
      float core = reveal == 0 ? fracture(glass.x + (innerMoon ? 2.7 : .7))
        : reveal == 1 ? .9 : .36 * sin(8. * glass.x + seconds * 1.45);
      float vein = abs(glass.y - core);
      float white = exp(-age * 8.) + exp(-vein * 8.) * trail;
      vec3 violet = vec3(.60, .24, 1.) * (.31 + .77 * fresnel) * trail;
      result = result * smoothstep(.0, .53, age) + violet + vec3(1.4,1.15,1.7) * white;
    }
    vec3 high = max(result - .65, 0.);
    result = min(result, .65) + high / (1. + high * 2.6);
  }
  colour = vec4(result, 1);
}`;

type Spin = {
  reveal: Reveal;
  study: Study;
  formation: number;
  angle: number;
  energy: number;
  flashAge: number;
  strike: number;
  direction: number;
};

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
  const hero = gl.getUniformLocation(program, 'hero');
  const energy = gl.getUniformLocation(program, 'energy');
  const storm = gl.getUniformLocation(program, 'storm');
  const time = gl.getUniformLocation(program, 'seconds');
  const twin = gl.getUniformLocation(program, 'twin');
  const study = gl.getUniformLocation(program, 'study');
  const reveal = gl.getUniformLocation(program, 'reveal');
  const formation = gl.getUniformLocation(program, 'formation');
  const phase = gl.getUniformLocation(program, 'phase');
  const tilt = gl.getUniformLocation(program, 'tilt');
  const inner = gl.getUniformLocation(program, 'innerMoon');

  return {
    draw(seconds: number, x: number, y: number, spin?: Spin) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(time, seconds);
      gl.uniform1f(hero, spin ? 1 : 0);
      gl.uniform1f(formation, spin?.formation ?? 5);
      gl.uniform1i(reveal, spin?.reveal === 'eclipse' ? 1 : spin?.reveal === 'silk' ? 2 : 0);
      const innerStudy = spin?.reveal !== 'eclipse' ? 0 : isCut(spin.study) ? cuts[spin.study] : spin.study === 'prism' ? 1 : spin.study === 'mercury' ? 2 : 3;
      gl.uniform1i(study, innerStudy);
      gl.uniform1f(twin, 1);
      gl.uniform1f(energy, spin?.energy ?? 0);
      if (spin) gl.uniform3f(storm, spin.flashAge, spin.strike, spin.direction);
      const turn = seconds * Math.PI / 8;
      gl.uniform1f(phase, spin?.angle ?? (turn - .58 * Math.sin(turn)));
      gl.uniform2f(tilt, spin ? 0 : x * .24, spin ? 0 : y * .19);
      const pair = spin && innerStudy === 3 && spin.formation > 2.32 && spin.formation < 3.97;
      for (let moon = 0; moon < (pair ? 3 : 2); moon++) {
        gl.uniform1i(inner, moon === 0 ? 0 : 1);
        if (moon === 2) gl.uniform1f(twin, -1);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (sides + 1) * 2, segments);
      }
    },
    dispose() { gl.deleteTexture(texture); gl.deleteProgram(program); },
  };
}
