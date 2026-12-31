import * as T from 'three'
import { place, surface } from './parts.js'

// Asphalt maps are the circuit's resident, mipmapped PBR set. The strip and
// highway advance in metres so neither the grain nor the paint slides on a
// recycled tile. Mirrors are projected with their actual last camera matrix.
export function surfaceRoad(scene, type, view) {
 const garage = type === 'showroom', coast = type === 'highway', air = type === 'drag'
 const city = !garage && !coast && !air
 const size = garage ? 60 : coast || air ? 800 : 660
 const width = coast ? 26 : size
 const {renderer, surfaces} = view
 const mirror = new T.PerspectiveCamera()
 const vp = new T.Matrix4(), dir = new T.Vector3()
 const strength = { value:0 }, mirrorMap = { value:null }
 const base = surfaces.asphalt
 const road = surface(garage ? 0x9097b8 : coast ? 0xbbc1ca : air ? 0x9c9ab0 : 0x7787a6,
   garage ? .71 : city ? .78 : .94, .035,
   {map:base.map, normalMap:base.normalMap, roughnessMap:base.roughnessMap})
 road.normalScale.setScalar(garage ? .19 : city ? .32 : .52)
 road.customProgramCacheKey = ()=>'road-'+type
 road.onBeforeCompile = shader => {
   Object.assign(shader.uniforms,{streetVP:{value:vp},streetMirror:mirrorMap,streetStrength:strength})
   shader.vertexShader = 'varying vec3 streetP;\n' + shader.vertexShader.replace('#include <project_vertex>',
     '#include <project_vertex>\n streetP=(modelMatrix*vec4(transformed,1.)).xyz;')
   shader.fragmentShader = `
   varying vec3 streetP;
   uniform mat4 streetVP;
   uniform sampler2D streetMirror;
   uniform float streetStrength;
   float stripe(float d,float radius,float px){
     return 1.-smoothstep(radius-px,radius+px,abs(d));
   }
   `+shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     vec2 metres=streetP.xz;
     float paint=0.;
     float x=abs(metres.x), z=metres.y;
     ${coast||air?`
       vec2 px=max(vec2(.0005),fwidth(metres)*.63);
       float dash=mod(z,12.)-6.;
       float white=0.,gold=0.;
       ${coast?`
         white=max(stripe(x-8.6,.105,px.x),
            stripe(x-4.3,.098,px.x)*stripe(dash,2.85,px.y));
         gold=stripe(x-.183,.078,px.x);
         // Twin dark wheel paths in each lane. No full-road overlay quads.
         float wheel=abs(abs(mod(x,4.3)-2.15)-.84);
       `:`
         gold=stripe(x,.098,px.x)*stripe(dash,4.,px.y);
         float wheel=abs(abs(mod(x,4.7)-2.35)-.89);
       `}
       diffuseColor.rgb*=.82+.18*smoothstep(.07,.56,wheel);
       paint=max(white,gold)*(1.-smoothstep(.12,.47,px.x));
       diffuseColor.rgb=mix(diffuseColor.rgb,white>gold?vec3(.78,.84,.92):vec3(1.,.53,.036),paint*.79);
     `:''}
   `).replace('#include <opaque_fragment>',`
      // Keep the HDR sun from washing out the wet, night-time avenues.
      outgoingLight-=reflectedLight.indirectSpecular*${city||garage?'.989':air?'.87':'.81'};
      outgoingLight=max(vec3(0.),outgoingLight);
      outgoingLight=outgoingLight/(1.+outgoingLight*.73);
      float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float fresnel=pow(1.-facing,3.);
      float patchiness=.86;
      vec2 ripple=vec2(0.);
      #ifdef USE_ROUGHNESSMAP
       float patches=texture2D(roughnessMap,metres*vec2(.075,.0375)).g;
       patchiness=.97-.49*smoothstep(.41,.83,patches);
       outgoingLight*=.83+.27*patches;
      #endif
      #ifdef USE_NORMALMAP
       ripple=texture2D(normalMap,vNormalMapUv).rg-.5;
      #endif
      float wet=patchiness*(1.-paint*.88)*(1.-smoothstep(46.,130.,length(vViewPosition)));
      float gloss=(.081+.69*fresnel)*wet;
      if(streetStrength>0.){
        vec4 projected=streetVP*vec4(streetP,1.);
        vec2 uv=projected.xy/max(.001,projected.w)*.5+.5;
        vec2 edge=min(uv,1.-uv);
        float border=smoothstep(.0,.045,min(edge.x,edge.y))*step(.0,projected.w);
        vec3 reflection=texture2D(streetMirror,uv+ripple*vec2(.065,.14)).rgb;
        outgoingLight=mix(outgoingLight,min(reflection,vec3(4.5)),border*gloss*streetStrength);
      }
      #include <opaque_fragment>
      if(streetStrength<0.)gl_FragColor.a=gloss*streetStrength;
   `)
 }
 const geo = new T.PlaneGeometry(width,size)
 const uv=geo.attributes.uv
 const period=garage?4:8
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*width/period,uv.getY(i)*size/period)
 const mesh=place(scene,geo,road,0,0,0,-Math.PI/2)
 mesh.castShadow=false
 if(type==='pursuit')mesh.layers.enable(1)
 mesh.userData.sharedMaps=true
 const polish=garage?.95:city?.78:air?.45:.39
 return {
  reflect(camera,focus,target,screen,skip) {
   // Move by a whole number of repeats of both texture frequencies.
   if(coast||air)mesh.position.z=Math.round(focus.z/80)*80
   strength.value=target ? polish : screen ? -polish : 0
   if(!target || skip)return
   mirrorMap.value=target.texture
   mirror.copy(camera,false)
   mirror.position.y*=-1
   mirror.up.set(0,1,0).applyQuaternion(camera.quaternion)
   mirror.up.y*=-1
   camera.getWorldDirection(dir)
   dir.y*=-1
   mirror.lookAt(dir.add(mirror.position))
   mirror.updateMatrixWorld()
   vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   const original=renderer.getRenderTarget()
   mesh.visible=false
   renderer.setRenderTarget(target)
   renderer.render(scene,mirror)
   renderer.setRenderTarget(original)
   mesh.visible=true
  }
 }
}
