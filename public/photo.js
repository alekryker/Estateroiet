'use strict';
// Shrinks a chosen photo before upload: phone photos are larger than the server accepts.
window.estatePhotoForm=async form=>{
 const data=new FormData(form),file=data.get('cover');
 if(!(file instanceof File)||!file.size)return data;
 let image;try{image=await createImageBitmap(file)}catch{throw new Error('เปิดรูปนี้ไม่ได้ กรุณาใช้ไฟล์ JPG, PNG หรือ WebP')}
 const scale=Math.min(1,1600/Math.max(image.width,image.height)),canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
 const context=canvas.getContext('2d');context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
 const blob=await new Promise(done=>canvas.toBlob(done,'image/jpeg',.82));
 if(!blob)throw new Error('ย่อรูปไม่สำเร็จ กรุณาลองรูปอื่น');
 data.set('cover',new File([blob],'cover.jpg',{type:'image/jpeg'}));
 return data;
};
