// 画面の仕上げ。明るいところのにじみ、手前と奥のぼけ、色の調整、床への映り込み。
// level：2 すべて、1 ぼけと映り込みなし、0 にじみと色だけを軽く。遅い端末では main.js が自動で下げる
import * as T from 'three';
const { max, floor } = Math;
// 舞台ごとの色。shade：暗い所に足す色、tint：全体にかける色、sat：鮮やかさ、con：明暗の差、bloom：にじみの強さ、vig：四隅の暗さ、far：奥のぼけの強さ
const GRADE = {
  roji: { shade: [.000, .006, .016], tint: [1.02, 1, .97], sat: .88, con: 1.08, bloom: .75, vig: .42, far: 0.36 },
  matsuri: { shade: [.008, .002, .014], tint: [1.02, 1, .97], sat: .94, con: 1.06, bloom: .7, vig: .4, far: 0.15 },
  live: { shade: [.004, .002, .018], tint: [1, .99, 1.03], sat: 1.04, con: 1.06, bloom: .85, vig: .36, far: 0.26 },
  okujo: { shade: [.012, .004, .016], tint: [1.03, .99, .96], sat: 1.02, con: 1.1, bloom: .5, vig: .32, far: 0.3 },
};
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
export function createLook(renderer, scene, camera, small) {
  const LIGHT = { type: T.HalfFloatType, format: T.RGBFormat, internalFormat: 'R11F_G11F_B10F' }, half = (o = {}) => new T.WebGLRenderTarget(4, 4, { ...LIGHT, depthBuffer: false, ...o }), main = new T.WebGLRenderTarget(4, 4, { ...LIGHT, samples: 4, depthTexture: new T.DepthTexture(4, 4) });
  const LV = small ? 4 : 5, down = Array.from({ length: LV }, () => half()), up = Array.from({ length: LV - 1 }, () => half()), soft = half({ format: T.RGBAFormat, internalFormat: null }), mirror = half({ depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.Scene(), eye = new T.Camera(); quad.frustumCulled = false; flat.add(quad);
  const mat = (uniforms, fragmentShader) => new T.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), vertexShader: VS, fragmentShader: 'varying vec2 u;\n' + fragmentShader, depthTest: false, depthWrite: false });
  const DEPTH = 'uniform sampler2D depth; uniform vec4 lens; float far(vec2 q){ float z=texture2D(depth,q).x; return lens.x*lens.y/(lens.y-z*(lens.y-lens.x)); }\n// 焦点（ロボットまでの距離）からのずれを、ぼけの大きさにする。手前は強く、奥は弱く\nfloat coc(vec2 q){ float z=far(q), d=lens.z; return z<d ? smoothstep(.22,.62,1.-z/d) : lens.w*smoothstep(.12,1.4,z/d-1.); }\n';
  const M = {
    // 1段目だけ、明るい所を取り出す
    pick: mat({ t: null, px: new T.Vector2() }, 'uniform sampler2D t; uniform vec2 px; vec3 g(vec2 o){ vec3 c=min(texture2D(t,u+o*px).rgb,vec3(24.)); float l=max(c.r,max(c.g,c.b)); return c*max(0.,l-.85)/max(l,.001)/(1.+l*.12); } void main(){ gl_FragColor=vec4((g(vec2(-.5))+g(vec2(.5))+g(vec2(.5,-.5))+g(vec2(-.5,.5)))*.25,1.); }'),
    down: mat({ t: null, px: new T.Vector2() }, 'uniform sampler2D t; uniform vec2 px; vec3 g(float x,float y){ return texture2D(t,u+vec2(x,y)*px).rgb; } void main(){ vec3 c=g(0.,0.)*.125+(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.125+(g(-2.,0.)+g(2.,0.)+g(0.,-2.)+g(0.,2.))*.0625+(g(-2.,-2.)+g(2.,-2.)+g(-2.,2.)+g(2.,2.))*.03125; gl_FragColor=vec4(c,1.); }'),
    up: mat({ t: null, add: null, px: new T.Vector2(), k: 1 }, 'uniform sampler2D t,add; uniform vec2 px; uniform float k; vec3 g(float x,float y){ return texture2D(t,u+vec2(x,y)*px).rgb; } void main(){ vec3 c=g(0.,0.)*4.+(g(-1.,0.)+g(1.,0.)+g(0.,-1.)+g(0.,1.))*2.+g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.); gl_FragColor=vec4(texture2D(add,u).rgb+c/16.*k,1.); }'),
    // ぼけ。ピントの合った所の色が、ぼけた所へにじまないようにする
    soft: mat({ t: null, depth: null, lens: new T.Vector4(), asp: 1, size: .009 }, `uniform sampler2D t; uniform float asp,size; ${DEPTH} void main(){ float c0=coc(u), w=1., a=c0; vec3 c=min(texture2D(t,u).rgb,vec3(5.)); for(int i=1;i<26;i++){ float f=float(i), r=sqrt(f/26.), th=f*2.39996; vec2 o=vec2(cos(th)/asp,sin(th))*r*size; float k=coc(u+o), z=smoothstep(r-.35,r+.05,far(u+o)>lens.z?min(k,c0+.02):k); c+=min(texture2D(t,u+o).rgb,vec3(5.))*z; w+=z; a+=k*z; } gl_FragColor=vec4(c/w,max(c0,a/w)); }`),
    last: mat({ t: null, bloom: null, blur: null, k: .7, dof: 1, shade: new T.Vector3(), tint: new T.Vector3(1, 1, 1), sat: 1, con: 1, vig: .3, asp: 1, now: 0, pop: 0 }, `uniform sampler2D t,bloom,blur; uniform float k,dof,sat,con,vig,asp,now,pop; uniform vec3 shade,tint;
      void main(){ vec3 c=texture2D(t,u).rgb; if(dof>0.){ vec4 b=texture2D(blur,u); c=mix(c,b.rgb,smoothstep(.04,.34,b.a)*dof); }
        c+=texture2D(bloom,u).rgb*k*(1.+pop*.6); c=c*tint*(1.+pop*.1)+shade; float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(l),c,sat)); c=pow(c/.18,vec3(con))*.18;
        vec2 q=(u-vec2(.5,.52))*vec2(mix(1.,asp,.35),1.); c*=1.-vig*smoothstep(.22,.95,length(q)*1.25); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float n=fract(sin(dot(gl_FragCoord.xy+fract(now)*61.,vec2(12.9898,78.233)))*43758.5453)-.5; gl_FragColor.rgb+=n*.022*(1.-.6*dot(gl_FragColor.rgb,vec3(.33))); }`),
  };
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(flat, eye); };
  // 床に映る景色。床の下から見上げるカメラで、もう一度描く
  const under = new T.PerspectiveCamera(), dir = new T.Vector3(), upv = new T.Vector3(), aim = new T.Vector3(), refl = { map: { value: mirror.texture }, m: { value: new T.Matrix4() }, on: { value: 0 } };
  const reflect = (hide) => {
    camera.updateMatrixWorld(); dir.set(0, 0, -1).transformDirection(camera.matrixWorld); upv.set(0, 1, 0).transformDirection(camera.matrixWorld); under.position.set(camera.position.x, -camera.position.y, camera.position.z); under.up.set(upv.x, -upv.y, upv.z); aim.set(dir.x, -dir.y, dir.z).add(under.position); under.lookAt(aim); under.projectionMatrix.copy(camera.projectionMatrix); under.projectionMatrixInverse.copy(camera.projectionMatrixInverse); under.updateMatrixWorld();
    refl.m.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
    const seen = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(mirror); renderer.render(scene, under); renderer.shadowMap.autoUpdate = auto; hide.forEach((o, i) => { o.visible = seen[i]; });
  };
  let G = GRADE.roji; const o = {
    level: small ? 1 : 2, pop: 0, refl,
    grade(id) { G = GRADE[id]; const v = M.last.uniforms; v.shade.value.set(...G.shade); v.tint.value.set(...G.tint); v.sat.value = G.sat; v.con.value = G.con; v.vig.value = G.vig; },
    resize() { const z = renderer.getDrawingBufferSize(new T.Vector2()), w = z.x, h = z.y; main.setSize(w, h); down.forEach((t, i) => t.setSize(max(2, floor(w / 2 ** (i + 1))), max(2, floor(h / 2 ** (i + 1))))); up.forEach((t, i) => t.setSize(down[i].width, down[i].height)); soft.setSize(down[0].width, down[0].height); mirror.setSize(max(2, floor(w * .38)), max(2, floor(h * .38))); M.soft.uniforms.asp.value = M.last.uniforms.asp.value = w / h; },
    // focus：ロボットまでの距離、hide：映り込みに描かないもの、wet：床が映り込む舞台か
    render(dt, now, focus, hide, wet) {
      o.pop *= Math.exp(-dt * 5); refl.on.value = o.level > 1 && wet ? 1 : 0; if (refl.on.value) reflect(hide);
      renderer.setRenderTarget(main); renderer.render(scene, camera); const px = (m, t) => m.uniforms.px.value.set(1 / t.width, 1 / t.height);
      M.pick.uniforms.t.value = main.texture; px(M.pick, down[0]); draw(M.pick, down[0]); for (let i = 1; i < LV; i++) { M.down.uniforms.t.value = down[i - 1].texture; px(M.down, down[i - 1]); draw(M.down, down[i]); }
      for (let i = LV - 2; i >= 0; i--) { const s = i === LV - 2 ? down[i + 1] : up[i + 1], v = M.up.uniforms; v.t.value = s.texture; v.add.value = down[i].texture; v.k.value = .9; px(M.up, s); draw(M.up, up[i]); }
      const v = M.last.uniforms; v.dof.value = o.level > 1 ? 1 : 0; if (o.level > 1) { const s = M.soft.uniforms; s.t.value = main.texture; s.depth.value = main.depthTexture; s.lens.value.set(camera.near, camera.far, focus, G.far); draw(M.soft, soft); }
      v.t.value = main.texture; v.bloom.value = up[0].texture; v.blur.value = soft.texture; v.k.value = G.bloom * .3; v.now.value = now; v.pop.value = o.pop; draw(M.last, null);
    } }; return o;
}
