package br.com.vdmtx.smnm;
import java.util.*;
final class PilotSmoke {
    static void require(boolean ok,String title){if(!ok)throw new AssertionError(title);System.out.println("OK: "+title);}
    public static void main(String[] args){
        List<SourceLinks.Target> links=SourceLinks.forEvent("usgs-us7000u7kb","USGS","https://unrelated.example/story");
        require(links.size()==2&&links.get(0).url.endsWith("/us7000u7kb/executive")&&links.get(1).url.endsWith("/us7000u7kb.geojson"),"USGS preserves the event ID on both official routes");
        links=SourceLinks.forEvent("eonet-EONET_27088","NASA EONET","https://www.metoc.navy.mil/jtwc/products/sh0727.tcw");
        require(links.size()==2&&links.get(0).url.equals("https://eonet.gsfc.nasa.gov/api/v3/events/EONET_27088"),"NASA record remains available independently of the linked partner");
        require(SourceLinks.forEvent("gdacs-1","GDACS","https://www.gdacs.org/report.aspx?eventid=1").size()==1,"GDACS report stays on the original event path");
        require(SourceLinks.official("https://earthquake.usgs.gov@evil.invalid/a")==null
                && SourceLinks.official("https://volcano.si.edu.evil.invalid/a")==null
                && SourceLinks.official("http://earthquake.usgs.gov/a")==null
                && SourceLinks.official("javascript:alert(1)")==null
                && SourceLinks.official("https://earthquake.usgs.gov:8443/a")==null,"Unapproved URL schemes and hosts are rejected");
        PinIndex<Integer> near=new PinIndex<>(32);
        near.add(31,31,1);near.add(33,33,2);near.add(66,27,3);
        require(near.pins.size()==2&&near.pins.get(0).items.equals(Arrays.asList(1,2)),"Markers across cell boundaries still cluster without losing records");
        near.reset();Random r=new Random(14);
        for(int i=0;i<900;i++)near.add(r.nextInt(390),r.nextInt(670),i);
        int records=0;boolean collision=false;
        for(PinIndex.Pin<Integer> a:near.pins){
            records+=a.items.size();
            for(PinIndex.Pin<Integer> b:near.pins)if(a!=b&&Math.hypot(a.x-b.x,a.y-b.y)<32)collision=true;
        }
        require(records==900&&!collision,"Dense clustering keeps all 900 records and avoids circle overlap");
    }
}
