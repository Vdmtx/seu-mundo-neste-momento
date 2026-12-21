package br.com.vdmtx.smnm;
import java.util.*;

final class PinIndex<T> {
    static final class Pin<T> {
        final float x,y;
        final List<T> items=new ArrayList<>();
        Pin(float x,float y,T item){this.x=x;this.y=y;items.add(item);}
    }
    final float gap;
    final Map<Long,ArrayList<Pin<T>>> cells=new HashMap<>();
    final List<Pin<T>> pins=new ArrayList<>();
    PinIndex(float gap){this.gap=gap;}
    long key(int x,int y){return ((long)x<<32)|(y&0xffffffffL);}
    void reset(){cells.clear();pins.clear();}
    void add(float x,float y,T item){
        int ix=(int)Math.floor(x/gap),iy=(int)Math.floor(y/gap);
        float best=gap*gap;Pin<T> nearest=null;
        for(int a=ix-1;a<=ix+1;a++)for(int b=iy-1;b<=iy+1;b++){
            List<Pin<T>> group=cells.get(key(a,b));if(group==null)continue;
            for(Pin<T> p:group){float dx=p.x-x,dy=p.y-y,d=dx*dx+dy*dy;if(d<best){best=d;nearest=p;}}
        }
        if(nearest!=null){nearest.items.add(item);return;}
        Pin<T> p=new Pin<>(x,y,item);pins.add(p);
        long index=key(ix,iy);ArrayList<Pin<T>> group=cells.get(index);
        if(group==null){group=new ArrayList<>();cells.put(index,group);}group.add(p);
    }
}
