package br.com.vdmtx.smnm;

import java.net.URI;
import java.net.HttpURLConnection;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.*;

final class SourceLinks {
    static final String USGS="https://earthquake.usgs.gov";
    static final int NOT_A_PAGE=-2;
    static final Set<String> APPROVED=new HashSet<>(Arrays.asList(
        "earthquake.usgs.gov","eonet.gsfc.nasa.gov","www.gdacs.org","gdacs.org",
        "irwin.doi.gov","volcano.si.edu","www.metoc.navy.mil","usicecenter.gov",
        "www.usicecenter.gov","www.tsunami.gov","tsunami.gov","www.weather.gov","weather.gov"));
    static final class Target {
        final String label,url;
        Target(String label,String url){this.label=label;this.url=url;}
    }
    static URI official(String raw){
        try{
            URI u=new URI(raw==null?"":raw.trim());
            String host=u.getHost();
            if(!"https".equalsIgnoreCase(u.getScheme())||host==null||!APPROVED.contains(host.toLowerCase(Locale.ROOT))
                ||u.getRawUserInfo()!=null||(u.getPort()!=-1&&u.getPort()!=443)||u.getRawPath()==null||u.getRawPath().length()<2)return null;
            return u;
        }catch(Exception e){return null;}
    }
    static URI readable(String raw){
        URI u=official(raw);
        if(u==null)return null;
        String p=u.getPath().toLowerCase(Locale.ROOT);
        if(p.startsWith("/api/")||p.startsWith("/earthquakes/feed/")||p.startsWith("/fdsnws/")
            ||p.matches(".*\\.(?:json|geojson|rss|atom|xml|csv|txt|tcw|ascat|zip|kml|nc|grib2)(?:/.*)?$")
            ||p.contains("/api/")||p.contains("/rss/"))return null;
        return u;
    }
    static boolean pageContent(String type,String attachment,String prefix){
        if(type==null)return false;
        String media=type.split(";",2)[0].trim().toLowerCase(Locale.ROOT);
        if(!media.equals("text/html")&&!media.equals("application/xhtml+xml"))return false;
        if(attachment!=null&&attachment.toLowerCase(Locale.ROOT).contains("attachment"))return false;
        String start=prefix.replace("\uFEFF","").trim().toLowerCase(Locale.ROOT);
        return start.startsWith("<!doctype html")||start.startsWith("<html")||start.startsWith("<!--")
            ||(media.equals("application/xhtml+xml")&&start.startsWith("<?xml")&&start.contains("<html"));
    }
    static int probe(String target)throws IOException{
        URI u=readable(target);
        if(u==null)return NOT_A_PAGE;
        long deadline=System.nanoTime()+5_000_000_000L;
        for(int i=0;i<3&&u!=null;i++){
            int budget=(int)((deadline-System.nanoTime())/1_000_000L);if(budget<=0)break;
            HttpURLConnection con=(HttpURLConnection)u.toURL().openConnection();
            con.setConnectTimeout(Math.max(1,Math.min(2400,budget)));
            con.setReadTimeout(Math.max(1,Math.min(2400,budget)));
            con.setInstanceFollowRedirects(false);
            con.setRequestProperty("User-Agent","SMNM-Android-Pilot/0.1.2");
            con.setRequestProperty("Accept","text/html, application/xhtml+xml");
            try{
                int status=con.getResponseCode();
                if(status>=300&&status<400){
                    String location=con.getHeaderField("Location");
                    if(location==null)return status;
                    try{u=readable(u.resolve(location).toString());}catch(IllegalArgumentException e){return NOT_A_PAGE;}
                    if(u==null)return NOT_A_PAGE;
                }else if(status>=200&&status<300){
                    try(InputStream stream=con.getInputStream()){
                        byte[] first=new byte[256];int n=stream.read(first);
                        String prefix=n>0?new String(first,0,n,StandardCharsets.UTF_8):"";
                        return pageContent(con.getContentType(),con.getHeaderField("Content-Disposition"),prefix)?status:NOT_A_PAGE;
                    }
                }else return status;
            }finally{con.disconnect();}
        }
        return 0;
    }
    static List<Target> forEvent(String id,String source,String raw){
        List<Target> items=new ArrayList<>();
        id=id==null?"":id;source=source==null?"":source;URI url=readable(raw);
        if(source.equalsIgnoreCase("USGS") && id.matches("(?i)usgs-[a-z0-9]{3,40}")){
            items.add(new Target("USGS · página do terremoto",USGS+"/earthquakes/eventpage/"+id.substring(5)+"/executive"));
        }else if(url!=null){
            String prefix=source.equalsIgnoreCase("NASA EONET")?"Fonte citada pela NASA · ":"Abrir fonte · ";
            items.add(new Target(prefix+url.getHost(),url.toASCIIString()));
        }
        return items;
    }
}
