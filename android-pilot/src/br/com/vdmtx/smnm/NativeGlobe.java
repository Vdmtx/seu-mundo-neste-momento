package br.com.vdmtx.smnm;

import android.content.Context;
import android.graphics.*;
import android.view.*;
import java.util.*;
import java.util.concurrent.*;

final class NativeGlobe extends View {
    interface Click {void hit(List<WorldData.Event> events);}
    private static final int SIZE=224,TW=512,TH=256;
    final ExecutorService worker=Executors.newSingleThreadExecutor();
    final GlobeMath.Raster raster=new GlobeMath.Raster(SIZE);
    final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
    final RectF target=new RectF();
    final PinIndex<WorldData.Event> pins;
    final float[] pos=new float[2];
    final ScaleGestureDetector scale;
    final Click callback;
    List<WorldData.Event> events=Collections.emptyList();
    WorldData.Thermal thermal;
    List<Path> outline;
    boolean heat,rendering,dirty,closed;
    Bitmap frame;
    int[] texture;
    GlobeMath.Camera desired=new GlobeMath.Camera(3,-28,1),shown=desired;
    float lastX,lastY,originX,originY;
    boolean moved;

    NativeGlobe(Context c,Click callback){
        super(c);this.callback=callback;pins=new PinIndex<>(dp(32));setClickable(true);setFocusable(true);
        setContentDescription("Globo 3D. Arraste para girar, use dois dedos para aproximar e toque nos eventos.");
        scale=new ScaleGestureDetector(c,new ScaleGestureDetector.SimpleOnScaleGestureListener(){
            @Override public boolean onScale(ScaleGestureDetector d){moved=true;camera(desired.lat,desired.lon,desired.scale*d.getScaleFactor());return true;}
        });
    }
    int dp(float v){return Math.round(v*getResources().getDisplayMetrics().density);}
    void setData(List<Path> boundary,WorldData.Thermal t,boolean temperature,List<WorldData.Event> pins){
        events=pins;
        if(outline!=boundary||thermal!=t||heat!=temperature||texture==null){
            outline=boundary;thermal=t;heat=temperature;
            Bitmap map=Bitmap.createBitmap(TW,TH,Bitmap.Config.ARGB_8888);Canvas canvas=new Canvas(map);
            canvas.drawColor(0xff193f66);
            Paint ink=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);ink.setColor(0xff72aa93);
            canvas.save();canvas.translate(TW*.5f,TH*.5f);canvas.scale(TW/360f,TH/180f);
            for(Path country:boundary)canvas.drawPath(country,ink);
            if(heat&&thermal!=null){ink.setColor(Color.WHITE);ink.setAlpha(172);
                canvas.drawBitmap(thermal.bitmap,null,new RectF(-180,-90,180,90),ink);ink.setAlpha(255);
            }
            ink.setStyle(Paint.Style.STROKE);ink.setStrokeWidth(.42f);ink.setColor(0x88142a3d);
            for(Path country:boundary)canvas.drawPath(country,ink);
            canvas.restore();int[] tex=new int[TW*TH];map.getPixels(tex,0,TW,0,0,TW,TH);map.recycle();
            texture=tex;requestFrame();
        }
        invalidate();
    }
    void camera(float lat,float lon,float zoom){desired=new GlobeMath.Camera(lat,lon,zoom);requestFrame();}
    void requestFrame(){
        if(closed||texture==null)return;
        if(rendering){dirty=true;return;}
        rendering=true;dirty=false;
        final GlobeMath.Camera toShow=desired;final int[] tex=texture;
        worker.execute(()->{
            int[] data=raster.render(toShow,tex,TW,TH);
            post(()->{
                if(closed)return;
                if(frame==null)frame=Bitmap.createBitmap(SIZE,SIZE,Bitmap.Config.ARGB_8888);
                frame.setPixels(data,0,SIZE,0,0,SIZE,SIZE);shown=toShow;rendering=false;
                invalidate();
                if(dirty&&getVisibility()==VISIBLE)requestFrame();
            });
        });
    }
    void stop(){closed=true;worker.shutdownNow();}
    float radius(){return Math.min(getWidth(),getHeight())*.46f*shown.scale;}
    @Override protected void onDraw(Canvas c){
        c.drawColor(0xff10253f);pins.reset();float cx=getWidth()*.5f,cy=getHeight()*.5f,r=radius();
        if(frame!=null&&r>0){
            target.set(cx-r,cy-r,cx+r,cy+r);p.setColor(0xffffffff);c.drawBitmap(frame,null,target,p);
            p.setStyle(Paint.Style.STROKE);p.setColor(0xffaccce6);p.setStrokeWidth(dp(1));c.drawCircle(cx,cy,r,p);p.setStyle(Paint.Style.FILL);
            for(WorldData.Event e:events){
                if(!shown.project(e.lat,e.lon,pos))continue;
                float x=cx+r*pos[0],y=cy-r*pos[1],pad=dp(13);
                if(x>=pad&&y>=pad&&x<=getWidth()-pad&&y<=getHeight()-pad) pins.add(x,y,e);
            }
            p.setTextSize(dp(11));p.setTypeface(Typeface.DEFAULT_BOLD);p.setTextAlign(Paint.Align.CENTER);
            for(PinIndex.Pin<WorldData.Event> marker:pins.pins){
                boolean group=marker.items.size()>1;
                float rad=dp(group?13:10);WorldData.Event e=marker.items.get(0);
                p.setColor(0xffffffff);c.drawCircle(marker.x,marker.y,rad+dp(1.4f),p);
                p.setColor(group?0xff142841:e.active()?e.kind.color:0xff5c6b79);c.drawCircle(marker.x,marker.y,rad,p);
                p.setColor(0xffffffff);c.drawText(group?Integer.toString(marker.items.size()):e.kind.code,marker.x,marker.y+dp(4),p);
            }
        }
        p.setTextAlign(Paint.Align.LEFT);p.setTextSize(dp(11));p.setColor(0xffe2effa);
        c.drawText(frame==null?"Preparando o globo…":"Globo 3D · arraste para girar",dp(12),dp(22),p);
        c.drawText("Natural Earth",dp(12),getHeight()-dp(9),p);
    }
    @Override public boolean onTouchEvent(MotionEvent e){
        scale.onTouchEvent(e);
        switch(e.getActionMasked()){
            case MotionEvent.ACTION_DOWN: lastX=originX=e.getX();lastY=originY=e.getY();moved=false;return true;
            case MotionEvent.ACTION_POINTER_DOWN: moved=true;return true;
            case MotionEvent.ACTION_POINTER_UP:
                int other=e.getActionIndex()==0?1:0;if(other<e.getPointerCount()){lastX=e.getX(other);lastY=e.getY(other);}return true;
            case MotionEvent.ACTION_MOVE:
                if(e.getPointerCount()==1&&!scale.isInProgress()){
                    float x=e.getX(),y=e.getY(),density=Math.max(1,radius());
                    moved|=Math.hypot(x-originX,y-originY)>dp(5);
                    if(moved)camera(desired.lat+(y-lastY)*55/density,desired.lon-(x-lastX)*55/density,desired.scale);
                    lastX=x;lastY=y;
                }return true;
            case MotionEvent.ACTION_UP:
                if(!moved){performClick();float x=e.getX(),y=e.getY();double best=dp(20);PinIndex.Pin<WorldData.Event> selected=null;
                    for(PinIndex.Pin<WorldData.Event> pin:pins.pins){double d=Math.hypot(pin.x-x,pin.y-y);if(d<best){best=d;selected=pin;}}
                    if(selected!=null)callback.hit(selected.items);
                }return true;
            default:return true;
        }
    }
    @Override public boolean performClick(){super.performClick();return true;}
}
