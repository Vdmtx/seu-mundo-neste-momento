package br.com.vdmtx.smnm;
import java.util.*;
final class PilotSmoke {
    static void require(boolean ok,String title){if(!ok)throw new AssertionError(title);System.out.println("OK: "+title);}
    public static void main(String[] args){
        List<SourceLinks.Target> links=SourceLinks.forEvent("usgs-us7000u7hy","USGS","https://earthquake.usgs.gov/earthquakes/feed/v1.0/detail/us7000u7hy.geojson");
        require(links.size()==1&&links.get(0).url.endsWith("/us7000u7hy/executive"),"Banda Sea reproducer only offers the readable USGS event page");
        links=SourceLinks.forEvent("eonet-EONET_27088","NASA EONET","https://www.metoc.navy.mil/jtwc/products/sh0727.tcw");
        require(links.isEmpty(),"NASA feeds and downloadable bulletins do not become browser actions");
        require(SourceLinks.forEvent("eonet-EONET_27010","NASA EONET","https://volcano.si.edu/volcano.cfm?vn=267020").size()==1,
                "Readable cited publisher pages are retained");
        require(SourceLinks.forEvent("gdacs-1","GDACS","https://www.gdacs.org/report.aspx?eventid=1").size()==1,"GDACS report stays on the original event path");
        require(SourceLinks.readable("https://eonet.gsfc.nasa.gov/api/v3/events/EONET_27088")==null
            && SourceLinks.readable("https://usicecenter.gov/pub/Iceberg_Tabular.csv")==null
            && !SourceLinks.pageContent("text/html",null,"{\"id\":\"json-as-html\"}")
            && !SourceLinks.pageContent("application/json",null,"{\"id\":1}")
            && !SourceLinks.pageContent("text/html","attachment; filename=\"data.html\"","<html>")
            && SourceLinks.pageContent("text/html; charset=utf-8",null,"<!DOCTYPE html><html>"),
            "Raw URLs, JSON payloads and attachments cannot pass the web page check");
        require(SourceLinks.official("https://earthquake.usgs.gov@evil.invalid/a")==null
                && SourceLinks.official("https://volcano.si.edu.evil.invalid/a")==null
                && SourceLinks.official("http://earthquake.usgs.gov/a")==null
                && SourceLinks.official("javascript:alert(1)")==null
                && SourceLinks.official("https://earthquake.usgs.gov:8443/a")==null,"Unapproved URL schemes and hosts are rejected");
        GlobeMath.Camera atlantic=new GlobeMath.Camera(0,-45,1);
        float[] pos=new float[2];
        require(atlantic.project(0,-45,pos)&&Math.abs(pos[0])<.00001&&Math.abs(pos[1])<.00001,
            "Globe projects its focus to the center");
        require(!atlantic.project(0,135,pos)&&atlantic.project(30,-45,pos)&&pos[1]>.49
            && atlantic.project(0,-15,pos)&&pos[0]>.49,"Globe projects north/east correctly and hides far-side pins");
        GlobeMath.Raster globe=new GlobeMath.Raster(64);
        int[] pixels=new int[360*180];
        for(int y=0;y<180;y++)for(int x=0;x<360;x++)pixels[y*360+x]=x<180?0xff0088ff:0xffff6600;
        int[] west=globe.render(atlantic,pixels,360,180),east=globe.render(new GlobeMath.Camera(0,45,1),pixels,360,180);
        int center=32*64+32;
        require(west[0]==0&&east[0]==0&&(west[center]&255)>220&&((east[center]>>16)&255)>220,
            "Software globe renders a round sphere and changes geographic texture when rotated");
        require(EventExport.fileName("../../smnm trial").matches("SMNM-[A-Za-z0-9_-]+\\.txt")
            &&EventExport.text("Banda Sea","Indonesia","USGS","20/12 22:33 UTC","Terremoto","M 4.4",-6.429,129.1208,
               "https://earthquake.usgs.gov/earthquakes/eventpage/us7000u7hy/executive",true).contains("registro de arquivo"),
            "Export uses a safe filename and retains source, coordinates and archival label");
        require(CardPolicy.site("usgs-us7000u7hy").endsWith("?event=usgs-us7000u7hy")
             &&CardPolicy.site("x&url=https://example.org").equals(CardPolicy.SITE)
             &&CardPolicy.priority("critical").equals("Crítica"),"Citizen deep link and Specialist priority formatting");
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
