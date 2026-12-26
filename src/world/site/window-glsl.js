// What a shop window shows: palette, dressed figures, shelves (used by the glass and by real walls inside).
export const SHOP_GLSL = `
        float mh(float x) { return fract(sin(x * 91.73) * 43758.5453); }
        float mh2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float mbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
        vec3 mpal(float h) { return h < 0.16 ? vec3(0.82, 0.78, 0.70) : h < 0.3 ? vec3(0.09, 0.09, 0.10) : h < 0.44 ? vec3(0.62, 0.22, 0.18) : h < 0.58 ? vec3(0.17, 0.27, 0.42) : h < 0.7 ? vec3(0.78, 0.52, 0.20) : h < 0.84 ? vec3(0.32, 0.42, 0.28) : vec3(0.80, 0.62, 0.62); }
        // a dressed window figure, 1.8 m tall, standing at the origin
        vec4 mfig(vec2 p, float s) {
          float px = fwidth(p.y) + 1e-4; float a = 0.0; vec3 c = vec3(0.0); vec3 skin = vec3(0.70, 0.62, 0.54);
          float dress = step(0.5, mh(s + 3.1));
          float legs = min(mbox(p - vec2(-0.09, 0.45), vec2(0.055, 0.45), 0.04), mbox(p - vec2(0.10, 0.45), vec2(0.055, 0.45), 0.04));
          vec3 lc = dress > 0.5 ? skin : mpal(mh(s + 9.0)) * 0.7;
          float k = 1.0 - smoothstep(-px, px, legs); c = mix(c, lc, k); a = max(a, k);
          float head = length((p - vec2(0.0, 1.69)) * vec2(1.25, 1.0)) - 0.105; head = min(head, mbox(p - vec2(0.0, 1.55), vec2(0.035, 0.07), 0.02));
          k = 1.0 - smoothstep(-px, px, head); c = mix(c, skin, k); a = max(a, k);
          float arm = min(mbox(p - vec2(-0.235 - 0.05 * (1.45 - p.y), 1.12), vec2(0.04, 0.34), 0.035), mbox(p - vec2(0.235 + 0.05 * (1.45 - p.y), 1.12), vec2(0.04, 0.34), 0.035));
          k = 1.0 - smoothstep(-px, px, arm); c = mix(c, mix(mpal(mh(s + 1.0)), skin, dress), k); a = max(a, k);
          float wv = mix(0.17, 0.17 + 0.17 * smoothstep(1.05, 0.5, p.y), dress);
          float body = mbox(p - vec2(0.0, mix(1.17, 0.98, dress)), vec2(wv + 0.03 * smoothstep(1.2, 1.45, p.y), mix(0.33, 0.52, dress)), 0.06);
          k = 1.0 - smoothstep(-px, px, body); vec3 bc = mpal(mh(s + 1.0)) * (0.86 + 0.14 * sin(p.x * 60.0 + s)); c = mix(c, bc, k); a = max(a, k);
          return vec4(c * (0.75 + 0.25 * smoothstep(-0.25, 0.25, p.x)), a);
        }
        vec3 mshelf(vec2 q, float st, float sd) {     // q: along, up (m)
          float px = fwidth(q.y) + fwidth(q.x);
          if (st < 0.5) {                              // rails of clothes, two high
            float r = floor(q.y / 1.75), v = fract(q.y / 1.75) * 1.75, i = floor(q.x / 0.085), h = mh2(vec2(floor(i / 5.0) + sd * 40.0, r));
            float len = 0.35 + 0.35 * mh2(vec2(floor(i / 9.0) + sd * 11.0, r + 3.0));
            float cloth = step(1.5 - len * 2.0, v) * step(v, 1.5) * step(q.y, 3.5);
            float folds = .79 + .16 * sin(q.x * 71.0) + .16 * mh2(vec2(i,r));
            vec3 rack = mix(vec3(.61,.58,.52),vec3(.11),step(abs(v-1.56),.025));
            return mix(rack, mpal(h)*folds, cloth * (1. - .3*smoothstep(.1,.5,px)));
          }
          float sh = st < 1.5 ? 0.42 : 0.52, r = floor(q.y / sh), v = fract(q.y / sh), w = st < 1.5 ? 0.33 : 0.26, i = floor(q.x / w + mh(r + sd) * 3.0), u = fract(q.x / w + mh(r + sd) * 3.0);
          float h = mh2(vec2(i, r + sd * 31.0)); vec3 wall = st < 1.5 ? vec3(0.86, 0.84, 0.80) : vec3(0.72, 0.60, 0.46);
          vec3 it = st < 1.5 ? mpal(h) : mix(mpal(h), vTint, 0.25) * 1.15;
          // Side views of trainers, and bottles with contrasting caps and paper labels.
          float hh = .42 + .4 * mh2(vec2(i,r+5.0));
          float dx = abs(u-.5), edge = min(.17,.012+px*.65), outline;
          if (st < 1.5) {
            float upper = .29+.17*(1.-smoothstep(.19,.69,u));
            outline = mbox(vec2(u-.5,v-(upper+.08)*.5), vec2(.438,(upper-.08)*.5),.068);
            it = mix(it,vec3(.91,.85,.76),1.-smoothstep(.145,.17,v));
          } else {
            float neck = smoothstep(hh*.60,hh*.83,v);
            float wd = mix(.27 + .12*h,.135,neck);
            outline = max(dx-wd, max(v-hh,.08-v));
            float tag = step(abs(v-.42*hh),hh*.12)*step(dx,.222);
            it = mix(it,vec3(.84,.74,.56),tag);
            it = mix(it,vec3(.085,.065,.047),step(hh*.87,v));
          }
          float on = (1.-smoothstep(-edge,edge,outline))*step(.5,r)*step(q.y,3.3)*step(.09,h);
          vec3 c = mix(wall*(.42+.5*v),it*(1.1-.81*dx),on);
          c = mix(c,vec3(.90,.83,.72),step(v,.07)*step(q.y,3.4));
          return mix(c, (wall + it) * 0.45, smoothstep(0.3, 1.0, px));
        }`;
