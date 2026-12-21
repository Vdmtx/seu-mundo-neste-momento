package br.com.vdmtx.smnm;

final class CardPolicy {
    static final String SITE="https://vdmtx.github.io/seu-mundo-neste-momento/";
    static String site(String eventId){
        if(eventId==null||!eventId.matches("[A-Za-z0-9_.~-]{1,150}"))return SITE;
        return SITE+"?event="+eventId;
    }
    static String priority(String severity){
        switch(severity==null?"":severity){
            case "critical": return "Crítica";
            case "high": return "Alta";
            case "medium": return "Moderada";
            case "low": return "Baixa";
            default: return "Não informada";
        }
    }
}
