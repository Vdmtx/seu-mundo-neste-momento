package br.com.vdmtx.smnm;

import java.util.Locale;

final class EventExport {
    static String fileName(String id){
        String s=(id==null?"":id).replaceAll("[^a-zA-Z0-9_-]","-").replaceAll("-{2,}","-");
        if(s.length()>65)s=s.substring(0,65);
        if(s.isEmpty()||s.replace("-","").isEmpty())s="ocorrencia";
        return "SMNM-"+s+".txt";
    }
    static String text(String title,String location,String source,String date,String kind,String summary,double lat,double lon,String link,boolean archived){
        return "SEU MUNDO NESTE MOMENTO\nFicha de ocorrência · Modo Especialista\n\n"
            +title+"\nCategoria: "+kind+"\nLocal: "+location+"\nFonte: "+source+"\nHorário: "+date+(archived?" · registro de arquivo":"")+"\n"
            +"Coordenadas: "+String.format(Locale.ROOT,"%.4f, %.4f",lat,lon)+"\n\n"+summary
            +(link==null||link.isEmpty()?"":"\n\nPágina da fonte: "+link)
            +"\n\nDados públicos. Não substitui os avisos oficiais.\n";
    }
}
