package br.com.vdmtx.smnm;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.text.*;
import java.util.*;
import org.json.*;

final class WorldData {
    static final String SITE = "https://vdmtx.github.io/seu-mundo-neste-momento/data/";
    static final String USGS = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson";
    static final String EONET = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=7&limit=120";
    static final long HOUR=3600000L;
    static final int LIMIT=2_100_000;
    enum Kind {
        EARTHQUAKE("Terremoto","T",0xff6944a4), FIRE("Incêndio","I",0xffa9431f),
        FLOOD("Inundação","A",0xff1757a0), STORM("Tempestade","C",0xff08725f),
        VOLCANO("Vulcão","V",0xffa33057), OTHER("Outro evento","O",0xff465474);
        final String label, code; final int color;
        Kind(String l,String c,int tint){label=l;code=c;color=tint;}
        static Kind from(String value) {
            String s=value.toLowerCase(Locale.ROOT);
            if(s.contains("quake"))return EARTHQUAKE;
            if(s.contains("fire"))return FIRE;
            if(s.contains("flood")||s.contains("tsunami"))return FLOOD;
            if(s.contains("storm")||s.contains("wind")||s.contains("cyclone"))return STORM;
            if(s.contains("volcano"))return VOLCANO;
            return OTHER;
        }
    }
    static final class Event {
        final String id,title,location,summary,source,url,severity,metric;
        final long date; final double lat,lon; final Kind kind;
        Event(String id,String title,String location,String summary,String source,String url,String severity,String metric,long date,double lat,double lon,Kind kind){
            this.id=id;this.title=title;this.location=location;this.summary=summary;this.source=source;this.url=url;this.severity=severity;this.metric=metric;this.date=date;this.lat=lat;this.lon=lon;this.kind=kind;
        }
        boolean active(){return date>0 && System.currentTimeMillis()-date<48*HOUR;}
        boolean important(){return severity.equals("critical")||severity.equals("high");}
        JSONObject json() throws JSONException {
            return new JSONObject().put("id",id).put("title",title).put("location",location).put("summary",summary).put("source",source)
                .put("url",url).put("severity",severity).put("metric",metric).put("time",date).put("lat",lat).put("lon",lon).put("category",kind.name());
        }
    }
    static final class City {
        final String name,uf,key;final double lat,lon;
        City(JSONArray a)throws JSONException{
            name=a.getString(1);uf=a.getString(2);lat=a.getDouble(3);lon=a.getDouble(4);key=normal(name+" "+uf);
        }
        String title(){return name+" · "+uf;}
    }
    static final class Thermal {
        final int cols,rows;final double step;final long date;final Bitmap bitmap;final double[] values;
        Thermal(JSONObject j)throws JSONException {
            cols=j.getInt("columns");rows=j.getInt("rows");step=j.getDouble("step");
            if(cols<2||cols>720||rows<2||rows>361||step<=0||Math.abs(cols*step-360)>0.01||Math.abs((rows-1)*step-180)>0.01||j.getDouble("latMin")!=-90||j.getDouble("lonMin")!=-180)throw new JSONException("Grade inválida");
            JSONArray a=j.getJSONArray("values");if(a.length()!=rows*cols)throw new JSONException("Tamanho da grade incorreto");
            date=time(j.getString("observedAt")); if(date<=0)throw new JSONException("Sem data da leitura");
            int[] pixels=new int[cols*rows];values=new double[pixels.length];
            for(int i=0;i<a.length();i++){double v=a.isNull(i)?Double.NaN:a.optDouble(i);values[i]=v;pixels[(rows-1-i/cols)*cols+i%cols]=Double.isNaN(v)?Color.TRANSPARENT:tint(v);}
            bitmap=Bitmap.createBitmap(pixels,cols,rows,Bitmap.Config.ARGB_8888);
        }
        double at(double lat,double lon){
            int x=Math.max(0,Math.min(cols-1,(int)Math.round((lon+180)/step)));
            int y=Math.max(0,Math.min(rows-1,(int)Math.round((lat+90)/step)));
            return values[y*cols+x];
        }
        private static final int[] COLORS={0xff442db4,0xff4e5be8,0xff4099ee,0xff46cde1,0xff4bcfa6,0xffbbda4e,0xffffbe42,0xffff673d,0xffcd244b};
        private static final double[] STOPS={-55,-35,-20,-5,10,20,30,40,55};
        static int tint(double v){
            for(int i=1;i<STOPS.length;i++)if(v<=STOPS[i]){
                double f=Math.max(0,(v-STOPS[i-1])/(STOPS[i]-STOPS[i-1]));
                int a=COLORS[i-1],b=COLORS[i];return Color.rgb((int)(Color.red(a)+f*(Color.red(b)-Color.red(a))),
                    (int)(Color.green(a)+f*(Color.green(b)-Color.green(a))), (int)(Color.blue(a)+f*(Color.blue(b)-Color.blue(a))));
            }
            return COLORS[COLORS.length-1];
        }
    }
    static String normal(String s) {
        return Normalizer.normalize(s,Normalizer.Form.NFD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT).trim();
    }
    static String read(InputStream input)throws IOException {
        try(InputStream in=input; ByteArrayOutputStream buffer=new ByteArrayOutputStream()){
            byte[] bytes=new byte[8192]; for(int n;(n=in.read(bytes))!=-1;){if(buffer.size()+n>LIMIT)throw new IOException("Resposta muito grande");buffer.write(bytes,0,n);}
            return new String(buffer.toByteArray(),StandardCharsets.UTF_8);
        }
    }
    static String asset(Context c,String name)throws IOException {return read(c.getAssets().open(name));}
    static String fetch(String url)throws IOException {
        HttpURLConnection con=(HttpURLConnection)new URL(url).openConnection();
        con.setConnectTimeout(7000);con.setReadTimeout(7000);con.setInstanceFollowRedirects(false);
        con.setRequestProperty("Accept","application/json");con.setRequestProperty("User-Agent","SMNM-Android-Pilot/0.1");
        try{if(con.getResponseCode()!=200)throw new IOException("HTTP "+con.getResponseCode());return read(con.getInputStream());}
        finally{con.disconnect();}
    }
    static JSONObject cached(Context c,String filename)throws Exception{return new JSONObject(read(c.openFileInput(filename)));}
    static void save(Context c,String filename,String value)throws IOException {
        android.util.AtomicFile file=new android.util.AtomicFile(new File(c.getFilesDir(),filename));
        FileOutputStream out=file.startWrite();try{out.write(value.getBytes(StandardCharsets.UTF_8));file.finishWrite(out);}catch(IOException e){file.failWrite(out);throw e;}
    }
    static long time(String raw){
        if(raw==null||raw.length()<19)return 0;
        try{SimpleDateFormat df=new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss",Locale.ROOT);df.setLenient(false);df.setTimeZone(TimeZone.getTimeZone("UTC"));return df.parse(raw.substring(0,19)).getTime();}catch(Exception e){return 0;}
    }
    static String date(long time){
        if(time<=0)return "horário indisponível";
        SimpleDateFormat f=new SimpleDateFormat("dd/MM HH:mm 'UTC'",Locale.forLanguageTag("pt-BR"));f.setTimeZone(TimeZone.getTimeZone("UTC"));return f.format(new Date(time));
    }
    static boolean coordinate(double lat,double lon){return Math.abs(lat)<=90 && Math.abs(lon)<=180;}
    static List<Event> snapshot(JSONObject j)throws JSONException{
        List<Event> out=new ArrayList<>();
        JSONArray a=j.getJSONArray("events");
        for(int i=0;i<Math.min(900,a.length());i++){
            JSONObject e=a.optJSONObject(i);if(e==null)continue;
            double lat=e.optDouble("lat"),lon=e.optDouble("lon");if(!coordinate(lat,lon))continue;
            long t=e.optLong("time",time(e.optString("timestamp")));if(t<=0||t>System.currentTimeMillis()+HOUR)continue;
            out.add(new Event(e.optString("id"),e.optString("title","Ocorrência"),e.optString("location"),e.optString("summary"),e.optString("source"),e.optString("url"),e.optString("severity"),e.optString("metric"),t,lat,lon,Kind.from(e.optString("category"))));
        }
        Collections.sort(out,(a1,b)->Long.compare(b.date,a1.date));return out;
    }
    static List<Event> usgs(JSONObject j)throws JSONException {
        List<Event> out=new ArrayList<>();JSONArray rows=j.getJSONArray("features");
        for(int i=0;i<Math.min(350,rows.length());i++){
            JSONObject e=rows.optJSONObject(i);if(e==null)continue;JSONObject p=e.optJSONObject("properties"),g=e.optJSONObject("geometry");
            if(p==null||g==null)continue;JSONArray a=g.optJSONArray("coordinates");if(a==null)continue;
            double lat=a.optDouble(1),lon=a.optDouble(0),mag=p.optDouble("mag");
            long date=p.optLong("time");
            if(!coordinate(lat,lon)||Double.isNaN(mag)||date<=0||date>System.currentTimeMillis()+HOUR)continue;
            out.add(new Event("usgs-"+e.optString("id"),String.format(Locale.forLanguageTag("pt-BR"),"Terremoto M %.1f",mag),p.optString("place"), depth(a.optDouble(2)), "USGS",p.optString("url"),mag>=7?"critical":mag>=6?"high":"medium",String.format(Locale.forLanguageTag("pt-BR"),"M %.1f",mag),date,lat,lon,Kind.EARTHQUAKE));
        }
        if(rows.length()>0&&out.isEmpty())throw new JSONException("Dados USGS inválidos");return out;
    }
    static String depth(double km){
        if(Double.isNaN(km)||Double.isInfinite(km))return "Magnitude informada pelo USGS.";
        return String.format(Locale.forLanguageTag("pt-BR"),"Profundidade estimada pelo USGS: %.1f km.",km);
    }
    static List<Event> eonet(JSONObject j)throws JSONException {
        List<Event> out=new ArrayList<>();JSONArray rows=j.getJSONArray("events");
        for(int i=0;i<Math.min(120,rows.length());i++){
            JSONObject e=rows.optJSONObject(i);if(e==null)continue;
            JSONArray geom=e.optJSONArray("geometry"),cats=e.optJSONArray("categories");if(geom==null||cats==null||cats.length()==0)continue;
            JSONObject loc=geom.optJSONObject(geom.length()-1),cat=cats.optJSONObject(0);if(loc==null||cat==null||!"Point".equals(loc.optString("type")))continue;
            JSONArray coord=loc.optJSONArray("coordinates");if(coord==null)continue;double lon=coord.optDouble(0),lat=coord.optDouble(1);long date=time(loc.optString("date"));
            if(!coordinate(lat,lon)||date<=0||date>System.currentTimeMillis()+HOUR)continue;
            Kind k=Kind.from(cat.optString("id"));
            String link=e.optString("link");
            JSONArray sources=e.optJSONArray("sources");
            if(sources!=null)for(int n=0;n<sources.length();n++){
                JSONObject entry=sources.optJSONObject(n);
                if(entry!=null && SourceLinks.readable(entry.optString("url"))!=null){link=entry.optString("url");break;}
            }
            double magnitude=loc.optDouble("magnitudeValue");String units=loc.optString("magnitudeUnit","");
            String metric=Double.isNaN(magnitude)||Double.isInfinite(magnitude)||units.isEmpty()?"":String.format(Locale.forLanguageTag("pt-BR"),"%.1f %s",magnitude,units);
            out.add(new Event("eonet-"+e.optString("id"),k.label,e.optString("title"),"Último ponto informado pela NASA EONET.", "NASA EONET",link,"medium",metric,date,lat,lon,k));
        }
        return out;
    }
    static double distance(double a,double b,double c,double d){
        double dy=Math.toRadians(c-a),dx=Math.toRadians(d-b);
        double s=Math.sin(dy/2)*Math.sin(dy/2)+Math.cos(Math.toRadians(a))*Math.cos(Math.toRadians(c))*Math.sin(dx/2)*Math.sin(dx/2);
        return 6371*2*Math.asin(Math.sqrt(Math.min(1,s)));
    }
}
