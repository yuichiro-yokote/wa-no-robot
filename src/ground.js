// 足もとの影と、輪から舞い上がる火の粉。影は、焼き込んだ光の上に立つ人とロボットを地面になじませる
import * as T from 'three';
const { exp, max, min, random, PI } = Math;
export function createGround(scene, people, robot, small) {
  const n = people.list.length * 3 + 3, geo = new T.InstancedBufferGeometry(), plane = new T.PlaneGeometry(2, 2).rotateX(-PI / 2), at = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); geo.index = plane.index; geo.setAttribute('position', plane.attributes.position); geo.setAttribute('uv', plane.attributes.uv); geo.setAttribute('at', at); geo.instanceCount = n;
  const shade = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 at; varying vec3 v; void main(){ v=vec3(uv*2.-1.,at.w); gl_Position=projectionMatrix*viewMatrix*vec4(position.x*at.z+at.x,.005,position.z*at.z+at.y,1.); }', fragmentShader: 'varying vec3 v; void main(){ float d=1.-min(1.,dot(v.xy,v.xy)); gl_FragColor=vec4(0.,0.,.004,v.z*d*d); }' })); shade.frustumCulled = false; shade.renderOrder = 1; scene.add(shade);
  const E = small ? 90 : 220, SLOT = 5, seed = new Float32Array(E * 4), slot = new Float32Array(E); for (let i = 0; i < E; i++) { seed.set([random(), random(), random(), random()], i * 4); slot[i] = i % SLOT; }
  const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(new Float32Array(E * 3), 3)); eg.setAttribute('seed', new T.BufferAttribute(seed, 4)); eg.setAttribute('slot', new T.BufferAttribute(slot, 1));
  const U = { now: { value: 0 }, h: { value: 800 }, c: { value: new T.Color(0xff8c33) }, burst: { value: Array.from({ length: SLOT }, () => new T.Vector2(-99, 0)) } };
  const ember = new T.Points(eg, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec4 seed; attribute float slot; uniform float now,h; uniform vec2 burst[${SLOT}]; varying float a; void main(){ vec2 b=burst[int(slot+.5)]; float life=.9+seed.w*1.5, t=(now-b.x)/life; a=t<0.||t>1.||seed.z>b.y ? 0. : sin(3.1416*sqrt(t))*(.6+.4*sin(now*(14.+seed.x*20.)+seed.y*40.)); float s=seed.x*6.28318, r=2.72+seed.y*.22, up=(1.1+2.1*seed.z)*(1.-exp(-t*1.7)); vec3 p=vec3(cos(s)*r,.03+up,sin(s)*r); p.xz+=vec2(sin(t*5.+seed.y*20.),cos(t*4.+seed.x*30.))*.16*t; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=a>0. ? max(1.5,h*(.012+.016*seed.w)/-m.z) : 0.; }`,
    fragmentShader: 'uniform vec3 c; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=max(0.,1.-d); gl_FragColor=vec4((c*k*k*3.+vec3(1.,.9,.75)*smoothstep(.4,.1,d)*4.)*a,1.); }' })); ember.frustumCulled = false; ember.renderOrder = 4; scene.add(ember);
  let k = 0; const p = new T.Vector3(), L = ['left_ankle_roll_link', 'right_ankle_roll_link'].map(robot.group), hip = robot.group('pelvis');
  return { shade, ember,
    // v：舞い上がる量（0〜1）
    spark(now, v = .4) { U.burst.value[k++ % SLOT].set(now, v); }, color(c) { U.c.value.set(c); },
    update(now, h) {
      U.now.value = now; U.h.value = h; let i = 0; const put = (x, y, z, r, a, rest) => { const up = max(0, y - rest); at.setXYZW(i++, x, z, r * (1 + up * .9), a * exp(-up * 4)); };
      for (const e of people.list) { for (const j of [17, 21]) { p.setFromMatrixPosition(e.bones[j].matrixWorld); const q = e.bones[j - 1].matrixWorld.elements; put((p.x + q[12]) / 2, min(p.y + .08, q[13]), (p.z + q[14]) / 2, .23, .8, .1); } p.setFromMatrixPosition(e.bones[0].matrixWorld); put(p.x, 0, p.z, .62, .5, 0); }
      for (const g of L) { const m = g.matrix.elements; put(m[12], m[14], -m[13], .2, .8, .07); } { const m = hip.matrix.elements; put(m[12], 0, -m[13], .5, .5, 0); } at.needsUpdate = true;
    } };
}
