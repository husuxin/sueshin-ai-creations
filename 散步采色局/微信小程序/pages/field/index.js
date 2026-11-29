const card = require('../../utils/card');
const SAMPLE = '/assets/terrace.jpg';
const size = card.CARD;
Page({
  data: { slots:[0,1,2], colors:['#DBAFA1','#CFAB78','#78A19B'], slot:0, title:'晒台，傍晚六点', ready:false, loaded:false, busy:false, status:'正在展开样张…' },
  onReady(){
    this.points=card.initialPoints();this.day=card.dateString();this.version=0;this.active=true;
    wx.createSelectorQuery().in(this).select('#postcard').fields({node:true,size:true,rect:true}).exec(results=>{
      if(!this.active)return;
      const item=results[0];
      if(!item||!item.node){this.setData({status:'请使用支持 2D Canvas 的基础库。'});return;}
      this.canvas=item.node;this.canvas.width=size.w;this.canvas.height=size.h;
      this.setData({ready:true});this.load(SAMPLE,true);
    });
  },
  onUnload(){this.active=false;this.version+=1;},
  redraw(){
    if(!this.picture||!this.canvas)return;
    const colors=card.renderCard(this.canvas,this.picture,this.points,this.data.title,this.day);
    if(colors.some((col,i)=>col!==this.data.colors[i]))this.setData({colors});
  },
  load(path,isSample){
    const id=++this.version;
    this.setData({loaded:false,status:'正在展开照片…'});
    const picture=this.canvas.createImage();
    picture.onload=()=>{
      if(!this.active||id!==this.version)return;
      const old=this.picture,points=this.points,oldTitle=this.data.title;
      this.picture=picture;this.points=card.initialPoints();
      this.setData({slot:0,title:isSample?'晒台，傍晚六点':'我的散步色票'});
      try{this.redraw();this.setData({loaded:true,status:isSample?'原创风景样张已就位。':'照片已就位，请在画面上取色。'});}
      catch(e){this.picture=old;this.points=points;this.setData({loaded:!!old,title:oldTitle,status:'无法读取此图的像素，请换一张 JPG 或 PNG。'});if(old)this.redraw();}
    };
    picture.onerror=()=>{if(this.active&&id===this.version)this.setData({loaded:!!this.picture,status:'无法打开照片，请换一张 JPG 或 PNG。'});};
    picture.src=path;
  },
  useSample(){if(this.canvas)this.load(SAMPLE,true);},
  pickPhoto(){
    wx.chooseMedia({count:1,mediaType:['image'],sourceType:['album','camera'],sizeType:['compressed'],
      success:res=>{if(this.active&&res.tempFiles&&res.tempFiles.length)this.load(res.tempFiles[0].tempFilePath,false);},
      fail:err=>{if(this.active&&!String(err.errMsg).includes('cancel'))this.setData({status:'未能打开相册或相机，也可以使用自带风景样张。'});}
    });
  },
  selectSlot(event){this.setData({slot:Number(event.currentTarget.dataset.slot)});},
  capturePoint(event){
    if(!this.data.loaded)return;
    const t=event.changedTouches&&event.changedTouches[0];if(!t)return;
    wx.createSelectorQuery().in(this).select('#postcard').boundingClientRect(r=>{
      if(!r||!this.active||!this.data.loaded)return;
      const relativeX=Number.isFinite(t.x)?t.x:t.clientX-r.left;
      const relativeY=Number.isFinite(t.y)?t.y:t.clientY-r.top;
      const a=card.displayRect(this.picture.width,this.picture.height);
      const p=card.location(relativeX*size.w/r.width,relativeY*size.h/r.height,a);if(!p)return;
      const slot=this.data.slot;this.points[slot]=p;this.redraw();this.setData({status:'第 '+(slot+1)+' 色已取为 '+this.data.colors[slot]+'。'});
    }).exec();
  },
  nameCard(event){this.setData({title:event.detail.value});this.redraw();},
  saveCard(){
    if(!this.data.loaded||this.data.busy)return;
    this.setData({busy:true});
    wx.canvasToTempFilePath({canvas:this.canvas,x:0,y:0,width:size.w,height:size.h,destWidth:size.w,destHeight:size.h,fileType:'png',
      success:res=>{
        if(!this.active)return;
        wx.saveImageToPhotosAlbum({filePath:res.tempFilePath,
          success:()=>{if(this.active)this.setData({status:'已将明信片保存到相册。'});},
          fail:()=>{
            if(!this.active)return;this.setData({status:'相册保存未完成。已生成预览，可长按图片保存。'});
            wx.previewImage({urls:[res.tempFilePath],current:res.tempFilePath});
          },
          complete:()=>{if(this.active)this.setData({busy:false});}
        });
      },
      fail:()=>{if(this.active)this.setData({status:'导出失败，请重试。',busy:false});}
    },this);
  }
});
