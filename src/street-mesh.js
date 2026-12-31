import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Bake each authored part once. The whole assembly then needs one draw
// for the chrome, rubber, glass, paint accents and other fixed colours.
export function bake(group, material, colorize = true){
 const parts=[]
 for(const piece of group.children){
   piece.updateMatrix()
   const geo=piece.geometry.index?piece.geometry.toNonIndexed():piece.geometry.clone()
   geo.applyMatrix4(piece.matrix)
   if(colorize){
     const color = piece.material.color, n=geo.attributes.position.count
     const rgb=new Float32Array(n*3)
     for(let i=0;i<n;i++)color.toArray(rgb,i*3)
     geo.setAttribute('color',new T.BufferAttribute(rgb,3))
   }
   geo.deleteAttribute('uv')
   parts.push(geo)
 }
 const mesh=new T.Mesh(mergeGeometries(parts),material)
 for(const g of parts)g.dispose()
 return mesh
}

export function instances(scene,shapes,material){
 if(!shapes.length)return
 const mat=material||new T.MeshStandardMaterial({roughness:.62,metalness:.12})
 const m=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat,shapes.length)
 const matrix=new T.Object3D(),color=new T.Color()
 shapes.forEach(([x,y,z,w,h,d,hex,ry=0,rx=0,rz=0],i)=>{
   matrix.position.set(x,y,z)
   matrix.scale.set(w,h,d)
   matrix.rotation.set(rx,ry,rz,'YXZ')
   matrix.updateMatrix()
   m.setMatrixAt(i,matrix.matrix)
   m.setColorAt(i,color.set(hex))
 })
 m.receiveShadow=!!mat.isMeshStandardMaterial
 scene.add(m)
 return m
}

// A continuous beam between two world points, batched with the nearby trim.
export function beam(list, a, b, width, color, height=width){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
 list.push([a[0]+x*.5,a[1]+y*.5,a[2]+z*.5,width,height,Math.hypot(x,y,z),
  color,Math.atan2(x,z),-Math.atan2(y,Math.hypot(x,z))])
}
