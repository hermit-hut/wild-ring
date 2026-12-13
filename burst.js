// A single expanding impact plane. Its origin is the glove's actual contact position.
import { T, mesh, clamp, camera } from './core.js'
const frag = `
uniform vec3 tint;
uniform float age,force,seed,style;
varying vec2 st;
float hash(float x){return fract(sin(x*31.37+seed)*4528.24);}
float band(float x,float w){return 1.-smoothstep(.001,w,abs(x));}
float streak(vec2 p,float theta,float n,float r,float u){
 float a=(atan(p.y,p.x)+theta)*.159155*n;
 float q=hash(floor(a+.5));
 float d=abs(fract(a+.5)-.5);
 float tip=(.48+.48*q)*(.33+.67*pow(u,.54));
 float k=r/tip;
 float w=(.047+.078*q)*max(.0,1.-k);
 return (1.-smoothstep(0.,w+.002,d))*smoothstep(.045+.78*u,.22+.78*u,k)*(1.-smoothstep(.77,1.,k));
}
void main(){
 vec2 p=st;float t=age,r=length(p)+.0001;
 float a=atan(p.y,p.x),b=1.-t,h=pow(t,.57);
 float d=r*(1.+.021*sin(a*12.+seed)+.014*cos(7.*a-5.*t));
 float glow=exp(-r*(10.-h*2.));
 float stars=streak(p,seed,13.,r,t)+.68*streak(p,2.6-seed,21.,r,t);
 float rim=band(d-.135-.53*h,.021+.013*b)*(max(0.,sin(a*3.-7.*t))+.18);
 float core=exp(-r*24.)*1.48+.38*exp(-abs(p.y+.14*p.x)*144.-r*3.5);
 float sig=0.;
 if(style==0.){
  float lane=p.x*.78+p.y*.48+.12*p.y*p.y+.32-.5*h;
  for(int j=0;j<3;j++)sig+=band(lane-.119*float(j),.032)*band(p.y,.84*h+.24);
 }else if(style==1.){
  for(int j=0;j<3;j++){
   float q=sin(a*2.+float(j)*1.5-6.*t)*.44+.56;
   sig+=band(d-.075*float(j)-.69*h,.014+.061*q)*q*q;
  }
 }else if(style==2.){
  for(int j=0;j<7;j++){
   float v=float(j)*.8976+seed+.2*h;
   vec2 q=p-(.28+.58*h)*vec2(cos(v),sin(v))*(.8+.2*sin(4.*v));
   sig+=max(band(q.x,.019)*band(q.y,.133),band(q.y,.013)*band(q.x,.086));
  }
 }else if(style==3.){
  float q=a*1.91+.14*sin(r*36.)+.12*sin(r*73.+seed)+.077*cos(r*133.);
  sig=band(fract(q)-.5,.077)*smoothstep(h*.65,h*.65+.11,r)*(1.-smoothstep(.3+.53*h,.43+.54*h,r));
 }
 float pulse=core*b*b*2.3;
 vec3 rgb=tint*(glow*1.15+stars*.89+rim*.64+sig*1.09)+vec3(1.,.954,.78)*(pulse+stars*.71+rim*.26+sig*.53);
 gl_FragColor=vec4(rgb,force*b*b*(1.-smoothstep(.86,1.,r)));
}`
export class Impact {
  constructor(root) {
    this.plane = mesh(
      root,
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        uniforms: {
          tint: { value: new T.Color() },
          age: { value: 0 },
          force: { value: 1 },
          seed: { value: 0 },
          style: { value: -1 },
        },
        vertexShader: `varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: frag,
        depthWrite: false,
        depthTest: false,
        transparent: true,
        blending: T.AdditiveBlending,
      }),
      0,
      0,
      0,
      false,
    )
    this.plane.renderOrder = 60
    this.plane.visible = false
  }
  play(pos, tint, strong, big, style = -1) {
    let m = this.plane,
      u = m.material.uniforms
    m.visible = true
    m.position.copy(pos)
    m.scale.setScalar(big ? 4.97 : strong ? 3.82 : 2.25)
    u.seed.value = Math.random() * 59
    u.style.value = style
    u.tint.value.set(tint)
    u.force.value = big ? 1.34 : strong ? 1.18 : 1.04
    this.life = big ? 0.45 : strong ? 0.323 : 0.217
    this.t = 0
  }
  update(dt) {
    let m = this.plane
    if (!m.visible) return
    m.quaternion.copy(camera.quaternion)
    this.t += dt
    m.material.uniforms.age.value = clamp(this.t / this.life)
    if (this.t >= this.life) m.visible = false
  }
}
