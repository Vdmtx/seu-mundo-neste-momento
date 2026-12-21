package br.com.vdmtx.smnm;

import java.net.URI;
import java.net.HttpURLConnection;
import java.io.IOException;
import java.util.*;

final class SourceLinks {
    static final String USGS="https://earthquake.usgs.gov";
    static final String NASA="https://eonet.gsfc.nasa.gov";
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
    static int probe(String target)throws IOException{
        URI u=official(target);
        long deadline=System.nanoTime()+5_000_000_000L;
        for(int i=0;i<3&&u!=null;i++){
            int budget=(int)((deadline-System.nanoTime())/1_000_000L);if(budget<=0)break;
            HttpURLConnection con=(HttpURLConnection)u.toURL().openConnection();
            con.setConnectTimeout(Math.max(1,Math.min(2400,budget)));
            con.setReadTimeout(Math.max(1,Math.min(2400,budget)));
            con.setInstanceFollowRedirects(false);
            con.setRequestProperty("User-Agent","SMNM-Android-Pilot/0.1.1");
            try{
                int status=con.getResponseCode();
                if(status>=300&&status<400){
                    String location=con.getHeaderField("Location");
                    if(location==null)return status;
                    try{u=official(u.resolve(location).toString());}catch(IllegalArgumentException e){return status;}
                    if(u==null)return status;
                }else return status;
            }finally{con.disconnect();}
        }
        return 0;
    }
    static List<Target> forEvent(String id,String source,String raw){
        List<Target> items=new ArrayList<>();
        id=id==null?"":id;source=source==null?"":source;URI url=official(raw);
        String sourceId;
        if(source.equalsIgnoreCase("USGS") && id.matches("(?i)usgs-[a-z0-9]{3,40}")){
            sourceId=id.substring(5);
            items.add(new Target("USGS · página do terremoto",USGS+"/earthquakes/eventpage/"+sourceId+"/executive"));
            items.add(new Target("USGS · registro técnico (JSON)",USGS+"/earthquakes/feed/v1.0/detail/"+sourceId+".geojson"));
        }else if(source.equalsIgnoreCase("NASA EONET") && id.matches("(?i)eonet-EONET_[0-9]+")){
            sourceId=id.substring(6).toUpperCase(Locale.ROOT);
            items.add(new Target("NASA EONET · registro técnico",NASA+"/api/v3/events/"+sourceId));
            if(url!=null && !url.getHost().equalsIgnoreCase("eonet.gsfc.nasa.gov")){
                items.add(new Target("Fonte citada pela NASA · "+url.getHost(),url.toASCIIString()));
            }
        }else if(url!=null){
            items.add(new Target("Abrir fonte · "+url.getHost(),url.toASCIIString()));
        }
        return items;
    }
}
