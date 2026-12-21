package br.com.vdmtx.smnm;

/** Orthographic camera on a unit sphere. Native UI owns the renderer and gestures. */
final class GlobeMath {
    static final class Camera {
        final double sinLat,cosLat,sinLon,cosLon;
        final float lat,lon,scale;
        Camera(float lat,float lon,float scale){
            this.lat=Math.max(-85,Math.min(85,lat)); this.lon=wrap(lon); this.scale=Math.max(1,Math.min(2.8f,scale));
            double a=Math.toRadians(this.lat),b=Math.toRadians(this.lon);
            sinLat=Math.sin(a);cosLat=Math.cos(a);sinLon=Math.sin(b);cosLon=Math.cos(b);
        }
        boolean project(double latitude,double longitude,float[] xy){
            double lat=Math.toRadians(latitude),lon=Math.toRadians(longitude-this.lon);
            double w=Math.cos(lat), z=w*Math.cos(lon),y=Math.sin(lat);
            double front=y*sinLat+z*cosLat;
            if(front<=.045)return false;
            xy[0]=(float)(w*Math.sin(lon));xy[1]=(float)(y*cosLat-z*sinLat);
            return true;
        }
    }
    static float wrap(float degrees){return ((degrees+180f)%360f+360f)%360f-180f;}
    static final class Raster {
        final int size;
        final float[] xs,ys,zs;
        Raster(int size){
            this.size=size;xs=new float[size*size];ys=new float[xs.length];zs=new float[xs.length];
            for(int j=0,i=0;j<size;j++)for(int k=0;k<size;k++,i++){
                float x=(2f*(k+.5f)/size)-1f,y=1f-2f*(j+.5f)/size,q=1f-x*x-y*y;
                xs[i]=x;ys[i]=y;zs[i]=q>0?(float)Math.sqrt(q):-1;
            }
        }
        int[] render(Camera c,int[] texture,int width,int height){
            int[] out=new int[xs.length];
            for(int i=0;i<out.length;i++){
                float z=zs[i];if(z<0)continue;
                double x=xs[i],y=ys[i],wy=y*c.cosLat+z*c.sinLat,wz=-y*c.sinLat+z*c.cosLat;
                double wx=x*c.cosLon+wz*c.sinLon,gz=wz*c.cosLon-x*c.sinLon;
                double u=(Math.atan2(wx,gz)+Math.PI)/(Math.PI*2),v=(Math.PI/2-Math.asin(Math.max(-1,Math.min(1,wy))))/Math.PI;
                int px=Math.min(width-1,Math.max(0,(int)(u*width))),py=Math.min(height-1,Math.max(0,(int)(v*height)));
                int rgb=texture[py*width+px];float shade=.76f+.24f*z;
                out[i]=0xff000000|((int)(((rgb>>16)&255)*shade)<<16)|((int)(((rgb>>8)&255)*shade)<<8)|(int)((rgb&255)*shade);
            }
            return out;
        }
    }
}
