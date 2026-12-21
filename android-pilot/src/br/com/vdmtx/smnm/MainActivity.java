package br.com.vdmtx.smnm;

import android.app.*;
import android.os.Bundle;
import java.io.OutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import android.content.*;
import android.content.res.ColorStateList;
import android.net.Uri;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.text.*;
import android.view.*;
import android.widget.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

public final class MainActivity extends Activity {
    static final int NAVY=0xff11273b, INK=0xff183349, BLUE=0xff126562, BG=0xfff6f9fb, MUTED=0xff465e70, WHITE=0xffffffff;
    static final int AQUA=0xff9fe9da, BORDER=0xffd7e3eb, SOFT=0xffe7f2f6;
    static final int WRAP=-2,FILL=-1;
    final ExecutorService workers=Executors.newFixedThreadPool(3);
    List<WorldData.Event> events=new ArrayList<>();
    List<WorldData.City> cities=new ArrayList<>();
    EnumSet<WorldData.Kind> kinds=EnumSet.allOf(WorldData.Kind.class);
    WorldData.Thermal thermal;
    TextView status, stats, coverage;
    ThermalLegend legend;
    List<WorldData.Event> visibleEventTypes=new ArrayList<>();
    Button mode,show,near,options,globeSwitch;
    LinearLayout expertBar;
    FrameLayout viewport;
    WorldMap map;
    NativeGlobe globe;
    boolean globeActive;
    static final int SAVE_EVENT=603;
    String pendingExport;
    boolean expert,showEvents=true,temperature=true,important=false,refreshing=false;
    String network="Abrindo os dados salvos…", eventInfo="Abrindo arquivo…";
    int dp(float v){return Math.round(v*getResources().getDisplayMetrics().density);}
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        if(state!=null){expert=state.getBoolean("expert");showEvents=state.getBoolean("pins",true);temperature=state.getBoolean("temp",true);pendingExport=state.getString("pendingExport");}
        getWindow().setStatusBarColor(NAVY);getWindow().setNavigationBarColor(NAVY);
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(BG);
        LinearLayout heading=new LinearLayout(this);heading.setGravity(Gravity.CENTER_VERTICAL);heading.setPadding(dp(12),dp(6),dp(10),dp(6));heading.setBackgroundColor(NAVY);
        ImageView logo=new ImageView(this);logo.setImageResource(getResources().getIdentifier("smnm_icon","drawable",getPackageName()));
        heading.addView(logo,new LinearLayout.LayoutParams(dp(43),dp(43)));
        LinearLayout titles=new LinearLayout(this);titles.setOrientation(LinearLayout.VERTICAL);titles.setPadding(dp(8),0,dp(4),0);
        TextView brand=line("SMNM",21,WHITE,true),sub=line("SEU MUNDO NESTE MOMENTO",9,AQUA,true);sub.setLetterSpacing(0.055f);
        titles.addView(brand);titles.addView(sub);heading.addView(titles,new LinearLayout.LayoutParams(0,WRAP,1));
        Button reload=button("Atualizar",false);styleButton(reload,0xff204155,WHITE,0xff375b70);
        reload.setOnClickListener(v->refresh());heading.addView(reload,new LinearLayout.LayoutParams(dp(81),dp(44)));
        root.addView(heading);
        LinearLayout actions=row();actions.setPadding(dp(8),dp(5),dp(8),dp(4));
        mode=button("Cidadão ▾",false);mode.setOnClickListener(v->new AlertDialog.Builder(this).setTitle("Escolher modo")
            .setSingleChoiceItems(new String[]{"Cidadão","Especialista"},expert?1:0,(d,i)->{
                boolean next=i==1;
                if(next!=expert){expert=next;showEvents=true;important=false;kinds=EnumSet.allOf(WorldData.Kind.class);
                    if(!expert)setGlobe(false);
                    map.overview();
                }d.dismiss();sync();
            }).setNegativeButton("Cancelar",null).show());
        show=button("Ocorrências",true);show.setOnClickListener(v->showList(filtered(),"Ocorrências",null));
        near=button("Meu entorno",false);near.setOnClickListener(v->chooseCity());
        for(Button b:new Button[]{mode,show,near}){LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(46),b==show?1.24f:1f);lp.setMargins(dp(2),0,dp(2),0);actions.addView(b,lp);}
        root.addView(actions);
        status=line("",11,MUTED,true);status.setPadding(dp(12),dp(4),dp(12),dp(5));status.setMaxLines(2);status.setBackgroundColor(SOFT);root.addView(status);
        expertBar=row();expertBar.setPadding(dp(12),0,dp(9),0);expertBar.setBackgroundColor(WHITE);
        TextView demo=line("ESPECIALISTA · DEMO",10,BLUE,true);demo.setLetterSpacing(.055f);
        expertBar.addView(demo,new LinearLayout.LayoutParams(0,WRAP,1));
        globeSwitch=button("Globo 3D",false);globeSwitch.setOnClickListener(v->setGlobe(!globeActive));
        expertBar.addView(globeSwitch,new LinearLayout.LayoutParams(WRAP,dp(44)));root.addView(expertBar);
        viewport=new FrameLayout(this);map=new WorldMap(this);viewport.addView(map,new FrameLayout.LayoutParams(FILL,FILL));
        root.addView(viewport,new LinearLayout.LayoutParams(FILL,0,1));
        if(expert)map.overview();
        LinearLayout feet=row();feet.setPadding(dp(12),dp(2),dp(10),dp(2));
        LinearLayout met=new LinearLayout(this);met.setOrientation(LinearLayout.VERTICAL);
        stats=line("",13,INK,true);coverage=line("",10,MUTED,false);coverage.setMaxLines(2);
        met.addView(stats);met.addView(coverage);feet.addView(met,new LinearLayout.LayoutParams(0,WRAP,1));
        options=button("Camadas",false);options.setOnClickListener(v->settings());feet.addView(options,new LinearLayout.LayoutParams(WRAP,dp(44)));
        root.addView(feet);
        legend=new ThermalLegend(this);root.addView(legend,new LinearLayout.LayoutParams(FILL,dp(32)));
        setContentView(root);sync();
        workers.execute(()->{
            List<WorldData.City> ci=new ArrayList<>();List<Path> outlines=new ArrayList<>(); WorldData.Thermal t=null;
            List<WorldData.Event> saved=new ArrayList<>();boolean found=false;
            try{
                JSONArray lands=new JSONArray(WorldData.asset(this,"land.json"));
                for(int i=0;i<lands.length();i++){JSONArray unit=lands.getJSONArray(i);Path p=new Path();
                    for(int j=0;j<unit.length();j++){JSONArray point=unit.getJSONArray(j);float x=(float)point.getDouble(0),y=(float)-point.getDouble(1);if(j==0)p.moveTo(x,y);else p.lineTo(x,y);}p.close();outlines.add(p);}
            }catch(Exception e){android.util.Log.w("SMNM","Contornos não carregados",e);}
            try{
                JSONArray c=new JSONArray(WorldData.asset(this,"cities.json"));
                for(int i=0;i<c.length();i++)ci.add(new WorldData.City(c.getJSONArray(i)));
            }catch(Exception e){android.util.Log.w("SMNM","Índice de cidades não carregado",e);}
            try{t=new WorldData.Thermal(WorldData.cached(this,"noaa.json"));}catch(Exception ignored){try{t=new WorldData.Thermal(new JSONObject(WorldData.asset(this,"temperature.json")));}catch(Exception e){android.util.Log.w("SMNM","Grade inicial não carregada",e);}}
            try{saved=WorldData.snapshot(WorldData.cached(this,"events.json"));found=true;}catch(Exception ignored){try{saved=WorldData.snapshot(new JSONObject(WorldData.asset(this,"snapshot.json")));}catch(Exception e){android.util.Log.w("SMNM","Arquivo de ocorrências não carregado",e);}}
            final WorldData.Thermal base=t;final List<WorldData.Event> archived=saved;final boolean hasCache=found;
            runOnUiThread(()->{if(isFinishing()||isDestroyed())return;map.land=outlines;cities=ci;thermal=base;events=archived;eventInfo=hasCache?"Ocorrências salvas, sem atualização":"Ocorrências de arquivo, não são alertas atuais";sync();refresh();});
        });
    }
    TextView line(String s,int sp,int color,boolean bold){TextView v=new TextView(this);v.setText(s);v.setTextSize(sp);v.setTextColor(color);if(bold)v.setTypeface(Typeface.DEFAULT,Typeface.BOLD);return v;}
    LinearLayout row(){LinearLayout row=new LinearLayout(this);row.setGravity(Gravity.CENTER_VERTICAL);row.setPadding(dp(6),dp(4),dp(6),dp(4));return row;}
    Button button(String s,boolean filled){
        Button b=new Button(this);b.setText(s);b.setTextSize(12);b.setAllCaps(false);
        b.setPadding(dp(6),0,dp(6),0);b.setMinWidth(0);b.setMinimumWidth(0);b.setElevation(0);b.setStateListAnimator(null);
        b.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        styleButton(b,filled?BLUE:WHITE,filled?WHITE:INK,filled?BLUE:BORDER);return b;
    }
    void styleButton(Button b,int fill,int text,int stroke){
        b.setTextColor(text);
        GradientDrawable bg=new GradientDrawable();bg.setColor(fill);bg.setCornerRadius(dp(10));bg.setStroke(dp(1),stroke);
        b.setBackground(new android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(0x360b6992),bg,null));
    }
    final class ThermalLegend extends View {
        final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG); final RectF band=new RectF();
        ThermalLegend(Context c){super(c);setContentDescription("Temperatura a dois metros: escala de menos 30 a mais 40 graus Celsius.");}
        @Override protected void onSizeChanged(int w,int h,int ow,int oh){
            band.set(dp(12),dp(3),Math.max(dp(13),w-dp(12)),dp(8));
            p.setShader(new LinearGradient(band.left,0,band.right,0,new int[]{
                WorldData.Thermal.tint(-30),WorldData.Thermal.tint(-15),WorldData.Thermal.tint(0),
                WorldData.Thermal.tint(20),WorldData.Thermal.tint(30),WorldData.Thermal.tint(40)},new float[]{0,15/70f,30/70f,50/70f,60/70f,1},Shader.TileMode.CLAMP));
        }
        @Override protected void onDraw(Canvas c){
            if(!temperature)return;
            Shader old=p.getShader();p.setAlpha(255);c.drawRoundRect(band,dp(2),dp(2),p);
            p.setShader(null);p.setColor(MUTED);p.setTextSize(dp(10));p.setTextAlign(Paint.Align.LEFT);c.drawText("−30 °C",band.left,dp(22),p);
            p.setTextAlign(Paint.Align.CENTER);c.drawText("Temperatura a 2 m",band.centerX(),dp(22),p);
            p.setTextAlign(Paint.Align.RIGHT);c.drawText("+40 °C",band.right,dp(22),p);p.setShader(old);
        }
    }
    @Override protected void onSaveInstanceState(Bundle out){
        super.onSaveInstanceState(out);out.putBoolean("expert",expert);out.putBoolean("pins",showEvents);
        out.putBoolean("temp",temperature);out.putString("pendingExport",pendingExport);
    }
    @Override public void onDestroy(){if(globe!=null)globe.stop();workers.shutdownNow();super.onDestroy();}
    void setGlobe(boolean on){
        globeActive=on&&expert;
        if(globeActive && globe==null){
            globe=new NativeGlobe(this,rows->{if(rows.size()==1)eventCard(rows.get(0));else showList(rows,"Ocorrências neste ponto",null);});
            viewport.addView(globe,new FrameLayout.LayoutParams(FILL,FILL));
        }
        map.setVisibility(globeActive?View.GONE:View.VISIBLE);
        if(globe!=null){globe.setVisibility(globeActive?View.VISIBLE:View.GONE);if(globeActive)globe.requestFrame();}
        sync();
    }
    void focusOn(double lat,double lon){
        if(globeActive&&globe!=null)globe.camera((float)lat,(float)lon,1.65f);else map.focus(lat,lon,5);
    }
    void refresh(){
        if(refreshing||workers.isShutdown())return;
        refreshing=true;network="Buscando atualizações…";sync();
        workers.execute(()->{
            try{
                String raw=WorldData.fetch(WorldData.SITE+"temperature.json");
                WorldData.Thermal updated=new WorldData.Thermal(new JSONObject(raw));
                if(updated.date>System.currentTimeMillis()+6*WorldData.HOUR)throw new IllegalArgumentException("Data futura");
                WorldData.Thermal prior=thermal;
                if(prior==null||updated.date>=prior.date){
                    WorldData.save(this,"noaa.json",raw);runOnUiThread(()->{if(!isDestroyed()){thermal=updated;sync();}});
                }
            }catch(Exception e){android.util.Log.w("SMNM","Grade térmica remota indisponível",e);}
        });
        workers.execute(()->{
            // Independent source failures must not hide records successfully retrieved from another feed.
            ExecutorService requests=Executors.newFixedThreadPool(3);
            CompletionService<List<WorldData.Event>> feeds=new ExecutorCompletionService<>(requests);
            feeds.submit(()->WorldData.usgs(new JSONObject(WorldData.fetch(WorldData.USGS))));
            feeds.submit(()->WorldData.eonet(new JSONObject(WorldData.fetch(WorldData.EONET))));
            feeds.submit(()->{
                JSONObject snap=new JSONObject(WorldData.fetch(WorldData.SITE+"snapshot.json"));
                long age=System.currentTimeMillis()-WorldData.time(snap.optString("generatedAt"));
                if(age>WorldData.HOUR||age< -5*60000)throw new IllegalStateException("Boletim SMNM fora da janela");
                List<WorldData.Event> rows=WorldData.snapshot(snap);for(Iterator<WorldData.Event> it=rows.iterator();it.hasNext();)if(!it.next().active())it.remove();return rows;
            });
            Map<String,WorldData.Event> unique=new LinkedHashMap<>();int successes=0;
            try{for(int i=0;i<3;i++)try{for(WorldData.Event e:feeds.take().get())unique.put(e.id,e);successes++;}catch(ExecutionException e){android.util.Log.w("SMNM","Fonte de ocorrências indisponível",e);}}
            catch(InterruptedException e){Thread.currentThread().interrupt();}finally{requests.shutdownNow();}
            List<WorldData.Event> found=new ArrayList<>(unique.values());Collections.sort(found,(a,b)->Long.compare(b.date,a.date));
            if(successes>0)try{JSONArray records=new JSONArray();for(WorldData.Event e:found)records.put(e.json());WorldData.save(this,"events.json",new JSONObject().put("events",records).toString());}catch(Exception e){android.util.Log.w("SMNM","Cache não gravado",e);}
            int n=successes;
            runOnUiThread(()->{if(isDestroyed())return;refreshing=false;network="";
                if(n>0){events=found;eventInfo=n+" de 3 fontes consultadas"+(n<3?" · cobertura parcial":"");}
                else eventInfo="Fontes indisponíveis · mostrando registros salvos";
                sync();
            });
        });
    }
    void sync(){
        mode.setText(expert?"Especialista ▾":"Cidadão ▾");mode.setContentDescription(expert?"Modo Especialista. Toque para escolher.":"Modo Cidadão. Toque para escolher.");
        show.setText("Ocorrências");
        options.setText(expert?"Filtros e camadas":"Camadas");
        String t=thermal==null?"Temperatura indisponível":"NOAA GFS · "+WorldData.date(thermal.date)+(System.currentTimeMillis()-thermal.date>10*WorldData.HOUR?" · leitura antiga":"");
        status.setText(t+(network.isEmpty()?"":"\n"+network));
        expertBar.setVisibility(expert?View.VISIBLE:View.GONE);
        globeSwitch.setText(globeActive?"Mapa 2D":"Globo 3D");
        visibleEventTypes=showEvents?filtered():Collections.emptyList();
        if(globeActive&&globe!=null)globe.setData(map.land,thermal,temperature,visibleEventTypes);
        stats.setText(showEvents?visibleEventTypes.size()+" ocorrências na seleção":temperature?"Temperatura global":"Mapa global · 2D");
        coverage.setText(showEvents?eventInfo:temperature?"Toque no mapa para consultar":"Ative uma camada para explorar.");
        legend.setVisibility(temperature?View.VISIBLE:View.GONE);
        map.invalidate();
    }
    List<WorldData.Event> filtered(){
        List<WorldData.Event> result=new ArrayList<>();
        for(WorldData.Event e:events)if(!expert||(kinds.contains(e.kind)&&(!important||e.important())))result.add(e);
        return result;
    }
    void settings(){
        String[] labels=expert?new String[]{"Temperatura NOAA","Marcadores de ocorrências","Só prioridade alta","Terremotos","Incêndios","Inundações","Tempestades","Vulcões","Outros"}:new String[]{"Temperatura NOAA","Marcadores de ocorrências"};
        boolean[] b=new boolean[labels.length];b[0]=temperature;b[1]=showEvents;
        if(expert){b[2]=important;for(WorldData.Kind k:WorldData.Kind.values())b[k.ordinal()+3]=kinds.contains(k);}
        new AlertDialog.Builder(this).setTitle(expert?"Filtros e camadas":"Camadas do mapa").setMultiChoiceItems(labels,b,(dialog,i,on)->{
            if(i==0)temperature=on;else if(i==1)showEvents=on;else if(i==2)important=on;else{WorldData.Kind k=WorldData.Kind.values()[i-3];if(on)kinds.add(k);else kinds.remove(k);}
            sync();
        }).setPositiveButton("Fechar",null).show();
    }
    void chooseCity(){
        if(cities.isEmpty()){new AlertDialog.Builder(this).setMessage("O índice de municípios está sendo carregado ou não está disponível.").setPositiveButton("Fechar",null).show();return;}
        LinearLayout content=new LinearLayout(this);content.setOrientation(LinearLayout.VERTICAL);content.setPadding(dp(14),dp(6),dp(14),dp(2));
        EditText search=new EditText(this);search.setSingleLine(true);search.setHint("Digite uma cidade, ex.: Palmas");search.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);content.addView(search);
        TextView prompt=line("Busque pelo nome do município ou nome e UF.",13,MUTED,false);content.addView(prompt);
        ListView results=new ListView(this);content.addView(results,new LinearLayout.LayoutParams(FILL,dp(220)));
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Meu entorno").setView(content).setNegativeButton("Cancelar",null).create();
        List<WorldData.City> matched=new ArrayList<>();
        ArrayAdapter<String> adapter=new ArrayAdapter<>(this,android.R.layout.simple_list_item_1,new ArrayList<>());results.setAdapter(adapter);
        search.addTextChangedListener(new TextWatcher(){
            public void beforeTextChanged(CharSequence s,int start,int count,int after){} public void onTextChanged(CharSequence s,int start,int before,int count){}
            public void afterTextChanged(Editable e){
                String key=WorldData.normal(e.toString());matched.clear();List<String> labels=new ArrayList<>();
                if(key.length()>=2){for(WorldData.City c:cities)if(c.key.startsWith(key))matched.add(c);
                    if(matched.size()<8)for(WorldData.City c:cities)if(!c.key.startsWith(key)&&c.key.contains(key))matched.add(c);
                    if(matched.size()>20)matched.subList(20,matched.size()).clear();
                    for(WorldData.City c:matched)labels.add(c.title());}
                adapter.clear();adapter.addAll(labels);
                prompt.setText(key.length()<2?"Digite pelo menos duas letras.":labels.isEmpty()?"Nenhum município encontrado.":"Selecione uma cidade. A localização não é solicitada.");
            }
        });
        results.setOnItemClickListener((p,v,i,id)->{WorldData.City c=matched.get(i);dialog.dismiss();focusOn(c.lat,c.lon);
            showNear(c);
        });
        dialog.show();
    }
    void showNear(WorldData.City c){
        List<WorldData.Event> rows=new ArrayList<>();
        for(WorldData.Event e:events)if(WorldData.distance(c.lat,c.lon,e.lat,e.lon)<=300)rows.add(e);
        Collections.sort(rows,(a,b)->Double.compare(WorldData.distance(c.lat,c.lon,a.lat,a.lon),WorldData.distance(c.lat,c.lon,b.lat,b.lon)));
        double value=thermal==null?Double.NaN:thermal.at(c.lat,c.lon);
        String message=(Double.isNaN(value)?"Temperatura indisponível":String.format(Locale.forLanguageTag("pt-BR"),"%.1f °C estimados · NOAA · %s",value,WorldData.date(thermal.date)))+"\nRaio de 300 km · "+eventInfo;
        showList(rows,c.title(),message);
    }
    void showList(List<WorldData.Event> rows,String title,String message){
        AlertDialog.Builder b=new AlertDialog.Builder(this).setTitle(title).setNegativeButton("Fechar",null);
        if(rows.isEmpty()){b.setMessage((message==null?eventInfo:message)+"\n\nNenhum registro nas fontes disponíveis. Isso não é uma confirmação de ausência de risco.").show();return;}
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setPadding(dp(12),0,dp(12),0);
        TextView intro=line((message==null?eventInfo:message)+"\n"+(expert?"Toque num registro para ver a fonte e baixar a ficha.":"Toque para ver o resumo; a ficha completa abre no site."),13,MUTED,false);intro.setPadding(dp(4),dp(6),dp(4),dp(8));box.addView(intro);
        ListView list=new ListView(this);box.addView(list,new LinearLayout.LayoutParams(FILL,dp(260)));
        int count=Math.min(100,rows.size());String[] display=new String[count];
        for(int i=0;i<count;i++){WorldData.Event e=rows.get(i);display[i]=e.kind.label+" · "+e.location+"\n"+e.source+" · "+WorldData.date(e.date)+(e.active()?"":" · arquivo");}
        list.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_list_item_1,display));
        AlertDialog dialog=b.setView(box).create();list.setOnItemClickListener((a,view,position,id)->{dialog.dismiss();eventCard(rows.get(position));});dialog.show();
    }
    void eventCard(WorldData.Event e){
        if(!expert){citizenCard(e);return;}
        ScrollView scrolling=new ScrollView(this);LinearLayout card=new LinearLayout(this);card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(17),dp(8),dp(17),dp(12));scrolling.addView(card);
        TextView stamp=line(e.kind.label.toUpperCase(Locale.forLanguageTag("pt-BR"))+"  ·  "+e.source,11,BLUE,true);
        stamp.setLetterSpacing(.04f);card.addView(stamp);
        TextView info=line(e.location+"\n"+WorldData.date(e.date)+(e.active()?"":" · registro de arquivo"),14,INK,true);info.setPadding(0,dp(5),0,dp(7));card.addView(info);
        TextView explainer=line("O QUE A FONTE INFORMA",11,BLUE,true);
        card.addView(explainer);
        TextView desc=line(e.summary.trim().isEmpty()?"A fonte não forneceu descrição adicional.":e.summary,14,INK,false);
        desc.setPadding(0,dp(4),0,dp(10));card.addView(desc);
        TextView metrics=line("DADOS DA OCORRÊNCIA",11,BLUE,true);card.addView(metrics);
        String coordinates=String.format(Locale.ROOT,"%.4f / %.4f",e.lat,e.lon);
        addDetail(card,"Prioridade no SMNM",CardPolicy.priority(e.severity));
        if(!e.metric.trim().isEmpty()&&!e.metric.equals("—"))addDetail(card,"Indicador da fonte",e.metric);
        addDetail(card,"Coordenadas",coordinates);
        addDetail(card,"Fonte",e.source);
        TextView scope=line("O registro reflete os dados disponíveis. Não substitui alertas oficiais.",11,MUTED,false);
        scope.setPadding(0,dp(2),0,dp(8));card.addView(scope);
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle(e.title).setView(scrolling).setNegativeButton("Fechar",null)
            .setNeutralButton("Ver no mapa",(d,w)->{showEvents=true;focusOn(e.lat,e.lon);sync();}).create();
        List<SourceLinks.Target> links=SourceLinks.forEvent(e.id,e.source,e.url);
        {
            Button download=button("Baixar ficha (.txt)",true);download.setMinHeight(dp(46));
            LinearLayout.LayoutParams dl=new LinearLayout.LayoutParams(FILL,WRAP);dl.bottomMargin=dp(10);
            card.addView(download,dl);download.setOnClickListener(v->saveEvent(e,links));
        }
        TextView hints=line(links.isEmpty()?"Não há página legível disponível nesta fonte. Os dados estão resumidos nesta ficha.":"FONTES DO REGISTRO",11,MUTED,true);card.addView(hints);
        for(SourceLinks.Target t:links){
            Button open=button(t.label+"  ↗",true);open.setGravity(Gravity.CENTER_VERTICAL|Gravity.START);open.setPadding(dp(12),dp(2),dp(8),dp(2));
            LinearLayout.LayoutParams op=new LinearLayout.LayoutParams(FILL,WRAP);op.topMargin=dp(5);open.setMinHeight(dp(46));
            card.addView(open,op);open.setOnClickListener(v->openSource(t,open));
            Button copy=button("Copiar link",false);copy.setContentDescription("Copiar link: "+t.label);copy.setOnClickListener(v->copySource(t.url));
            card.addView(copy,new LinearLayout.LayoutParams(WRAP,dp(44)));
        }
        dialog.show();
    }
    void citizenCard(WorldData.Event e){
        String text=e.kind.label+" · "+e.location+"\n"+WorldData.date(e.date)+(e.active()?"":" · registro de arquivo")
            +"\n\nPara ver a ficha completa, abra a ocorrência no site do SMNM.";
        new AlertDialog.Builder(this).setTitle(e.title).setMessage(text).setNegativeButton("Fechar",null)
            .setPositiveButton("Ver no site ↗",(dialog,which)->{
                Intent open=new Intent(Intent.ACTION_VIEW,Uri.parse(CardPolicy.site(e.id)));
                open.addCategory(Intent.CATEGORY_BROWSABLE);
                try{startActivity(open);}catch(ActivityNotFoundException|SecurityException x){
                    new AlertDialog.Builder(this).setTitle("Não foi possível abrir o site").setMessage(CardPolicy.site(e.id))
                        .setPositiveButton("Copiar link",(d,w)->copySource(CardPolicy.site(e.id))).setNegativeButton("Fechar",null).show();
                }
            }).show();
    }
    void addDetail(LinearLayout card,String title,String value){
        TextView row=line(title+": "+(value==null||value.trim().isEmpty()?"Não informado":value),13,INK,false);
        row.setPadding(0,dp(3),0,dp(3));card.addView(row);
    }
    void saveEvent(WorldData.Event event,List<SourceLinks.Target> links){
        pendingExport=EventExport.text(event.title,event.location,event.source,WorldData.date(event.date),event.kind.label,
            "Prioridade no SMNM: "+CardPolicy.priority(event.severity)
                +(event.metric.trim().isEmpty()?"":"\nIndicador da fonte: "+event.metric)+"\n\n"+event.summary,
            event.lat,event.lon,links.isEmpty()?null:links.get(0).url,!event.active());
        Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT);
        save.addCategory(Intent.CATEGORY_OPENABLE);save.setType("text/plain");
        save.putExtra(Intent.EXTRA_TITLE,EventExport.fileName(event.id));
        try{startActivityForResult(save,SAVE_EVENT);}
        catch(ActivityNotFoundException e){pendingExport=null;Toast.makeText(this,"O aparelho não tem um seletor de arquivos.",Toast.LENGTH_LONG).show();}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request!=SAVE_EVENT)return;
        String saved=pendingExport;pendingExport=null;
        if(result!=RESULT_OK||data==null||data.getData()==null||saved==null)return;
        Uri chosen=data.getData();
        workers.execute(()->{
            boolean done=false;
            try(OutputStream out=getContentResolver().openOutputStream(chosen,"wt")){
                if(out==null)throw new IOException("Destino inacessível");
                out.write(saved.getBytes(StandardCharsets.UTF_8));out.flush();done=true;
            }catch(Exception e){android.util.Log.w("SMNM","Falha ao gravar a ficha",e);done=false;}
            boolean ok=done; runOnUiThread(()->{if(!isDestroyed())Toast.makeText(this,ok?"Ficha salva":"Não foi possível salvar a ficha",Toast.LENGTH_LONG).show();});
        });
    }
    void openSource(SourceLinks.Target target,Button button){
        if(SourceLinks.readable(target.url)==null||workers.isShutdown())return;
        button.setEnabled(false);button.setText("Conferindo o link…");
        workers.execute(()->{
            int status=0;try{status=SourceLinks.probe(target.url);}catch(Exception ignored){}
            final int code=status;
            runOnUiThread(()->{
                if(isDestroyed()||!button.isAttachedToWindow())return;
                button.setEnabled(true);button.setText(target.label+"  ↗");
                if(code>=200&&code<300){launchSource(target);return;}
                String why=code==SourceLinks.NOT_A_PAGE?"A fonte retornou dados técnicos, não uma página de leitura. O app não abriu o navegador.":code==403?"A fonte bloqueou a consulta (403).":code==404||code==410?
                    "A fonte informou que o endereço não está mais disponível ("+code+").":code==0?
                    "A fonte não respondeu à consulta do app.":code>=300&&code<400?"A fonte redirecionou para um endereço que o app não pôde confirmar.":"A fonte respondeu com erro ("+code+").";
                AlertDialog.Builder fallback=new AlertDialog.Builder(this).setTitle("Fonte não confirmada").setMessage(why+" A ficha continua disponível aqui.").setNegativeButton("Voltar",null);
                if(code==403||code==0)fallback.setPositiveButton("Tentar no navegador",(d,w)->launchSource(target));
                fallback.show();
            });
        });
    }
    void launchSource(SourceLinks.Target target){
        if(SourceLinks.readable(target.url)==null)return;
        try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(target.url)).addCategory(Intent.CATEGORY_BROWSABLE));}
        catch(ActivityNotFoundException|SecurityException ex){
            new AlertDialog.Builder(this).setTitle("Não foi possível abrir o navegador").setMessage(target.url).setPositiveButton("Copiar link",(d,w)->copySource(target.url)).setNegativeButton("Fechar",null).show();
        }
    }
    void copySource(String url){
        android.content.ClipboardManager cb=(android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);
        if(cb!=null){cb.setPrimaryClip(ClipData.newPlainText("Fonte SMNM",url));Toast.makeText(this,"Link copiado",Toast.LENGTH_SHORT).show();}
    }
    final class WorldMap extends View {
        final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
        final RectF rect=new RectF(), world=new RectF(-180,-90,180,90);
        List<Path> land=new ArrayList<>();
        final PinIndex<WorldData.Event> index=new PinIndex<>(dp(32));
        final Path icon=new Path();
        float centerX=-18,centerY=-10,zoom=1,pointerX,pointerY,prevX,prevY;
        boolean moved,fullWorld;
        final ScaleGestureDetector scale;
        WorldMap(Context ctx){
            super(ctx);setFocusable(true);setClickable(true);setContentDescription("Mapa 2D. Use dois dedos para ampliar. Use Meu entorno para buscar por cidade.");
            scale=new ScaleGestureDetector(ctx,new ScaleGestureDetector.SimpleOnScaleGestureListener(){
                @Override public boolean onScale(ScaleGestureDetector detector){float previous=unit();float x=detector.getFocusX()-getWidth()/2f,y=detector.getFocusY()-getHeight()/2f;
                    zoom=Math.max(1,Math.min(15,zoom*detector.getScaleFactor()));float ratio=1/previous-1/unit();centerX+=x*ratio;centerY+=y*ratio;
                    moved=true;clipCenter();invalidate();return true;}
            });
        }
        void focus(double lat,double lon,float z){centerX=(float)lon;centerY=(float)-lat;zoom=z;clipCenter();invalidate();}
        void overview(){fullWorld=expert;centerX=expert?0:-18;centerY=expert?0:-10;zoom=1;clipCenter();invalidate();}
        float unit(){float w=getWidth()/360f,h=getHeight()/180f;return (fullWorld?Math.min(w,h):Math.max(w,h))*zoom;}
        float wrap(float v){return (v+540)%360-180;}
        void clipCenter(){
            centerX=wrap(centerX);
            if(unit()>0){float lim=Math.max(0,90-getHeight()/2f/unit());centerY=Math.max(-lim,Math.min(lim,centerY));}
        }
        @Override protected void onDraw(Canvas c){
            super.onDraw(c);c.drawColor(0xffc6dae9);float z=unit();
            if(z<=0)return;
            float tx=getWidth()/2f-centerX*z,ty=getHeight()/2f-centerY*z;
            c.save();c.translate(tx,ty);c.scale(z,z);
            for(int turn=-1;turn<=1;turn++){
                c.save();c.translate(turn*360,0);
                paint.setStyle(Paint.Style.FILL);paint.setColor(0xffe6eddb);
                for(Path p:land)c.drawPath(p,paint);
                if(temperature&&thermal!=null){
                    paint.setColor(Color.WHITE);paint.setAlpha(184);c.drawBitmap(thermal.bitmap,null,world,paint);paint.setAlpha(255);
                }
                paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(dp(1)/z);paint.setColor(temperature&&thermal!=null?0x8f183349:0xaa607783);
                for(Path p:land)c.drawPath(p,paint);c.restore();
            }
            c.restore();paint.setStyle(Paint.Style.FILL);
            index.reset();
            if(showEvents){
                for(WorldData.Event e:visibleEventTypes){
                    float x=getWidth()/2f+wrap((float)e.lon-centerX)*z,y=getHeight()/2f+((float)-e.lat-centerY)*z;
                    float inset=dp(15);if(x<inset||y<inset||x>getWidth()-inset||y>getHeight()-inset)continue;
                    index.add(x,y,e);
                }
                paint.setTypeface(Typeface.create("sans-serif",Typeface.BOLD));paint.setTextSize(dp(11));paint.setTextAlign(Paint.Align.CENTER);
                long now=System.currentTimeMillis();
                for(PinIndex.Pin<WorldData.Event> p:index.pins){
                    WorldData.Event event=p.items.get(0);boolean cluster=p.items.size()>1;boolean aged=now-event.date>48*WorldData.HOUR;
                    float r=dp(cluster?13:11);
                    paint.setColor(0xfffdfefe);c.drawCircle(p.x,p.y,r+dp(1.6f),paint);
                    paint.setColor(cluster?NAVY:aged?0xff617383:event.kind.color);c.drawCircle(p.x,p.y,r,paint);
                    paint.setColor(WHITE);
                    if(cluster)c.drawText(""+p.items.size(),p.x,p.y+dp(4),paint);
                    else glyph(c,p.x,p.y,event.kind);
                }
            }
            paint.setColor(0xeef7fafc);rect.set(dp(6),getHeight()-dp(24),dp(179),getHeight()-dp(5));c.drawRoundRect(rect,dp(4),dp(4),paint);
            paint.setColor(INK);paint.setTypeface(Typeface.DEFAULT);paint.setTextSize(dp(10));paint.setTextAlign(Paint.Align.LEFT);c.drawText("Natural Earth · mapa 2D",dp(10),getHeight()-dp(10),paint);
        }
        void glyph(Canvas c,float x,float y,WorldData.Kind kind){
            c.save();c.translate(x,y);
            float d=dp(8)/8f;c.scale(d,d);
            icon.reset();paint.setStrokeWidth(1.65f);paint.setStrokeJoin(Paint.Join.ROUND);paint.setStrokeCap(Paint.Cap.ROUND);paint.setStyle(Paint.Style.STROKE);
            switch(kind){
                case EARTHQUAKE:icon.moveTo(-6,1);icon.lineTo(-3,1);icon.lineTo(-1,-4);icon.lineTo(1,5);icon.lineTo(3,-1);icon.lineTo(6,-1);break;
                case FIRE:icon.moveTo(-.5f,-6);icon.cubicTo(4,-4,7,0,4,4);icon.cubicTo(2,7,-4,6,-5,2);icon.cubicTo(-6,-1,-2,-3,-.5f,-6);break;
                case FLOOD:icon.moveTo(-6,0);icon.quadTo(-4,-2,-2,0);icon.quadTo(0,2,2,0);icon.quadTo(4,-2,6,0);
                    icon.moveTo(-6,4);icon.quadTo(-4,2,-2,4);icon.quadTo(0,6,2,4);icon.quadTo(4,2,6,4);break;
                case STORM:icon.moveTo(2,-6);icon.lineTo(-4,1);icon.lineTo(1,1);icon.lineTo(-2,6);break;
                case VOLCANO:icon.moveTo(-6,5);icon.lineTo(-1,-3);icon.lineTo(1,-3);icon.lineTo(6,5);icon.close();
                    icon.moveTo(0,-5);icon.lineTo(1,-7);break;
                default:c.drawCircle(0,0,3,paint);break;
            }
            c.drawPath(icon,paint);paint.setStyle(Paint.Style.FILL);c.restore();
        }
        @Override public boolean onTouchEvent(android.view.MotionEvent e){
            scale.onTouchEvent(e);
            switch(e.getActionMasked()){
                case MotionEvent.ACTION_DOWN:pointerX=prevX=e.getX();pointerY=prevY=e.getY();moved=false;return true;
                case MotionEvent.ACTION_POINTER_DOWN:moved=true;return true;
                case MotionEvent.ACTION_POINTER_UP:
                    int other=e.getActionIndex()==0?1:0;if(other<e.getPointerCount()){prevX=e.getX(other);prevY=e.getY(other);}return true;
                case MotionEvent.ACTION_MOVE:
                    if(e.getPointerCount()!=1||scale.isInProgress())return true;
                    float x=e.getX(),y=e.getY();moved |= Math.hypot(x-pointerX,y-pointerY)>dp(6);
                    if(moved&&unit()>0){centerX-=(x-prevX)/unit();centerY-=(y-prevY)/unit();clipCenter();invalidate();}
                    prevX=x;prevY=y;return true;
                case MotionEvent.ACTION_UP:
                    if(!moved){performClick();tap(e.getX(),e.getY());}return true;
                case MotionEvent.ACTION_CANCEL:return true;
                default:return true;
            }
        }
        @Override public boolean performClick(){super.performClick();return true;}
        void tap(float x,float y){
            PinIndex.Pin<WorldData.Event> winner=null;double best=dp(21);
            if(showEvents)for(PinIndex.Pin<WorldData.Event> p:index.pins){double d=Math.hypot(p.x-x,p.y-y);if(d<best){best=d;winner=p;}}
            if(winner!=null){if(winner.items.size()==1)eventCard(winner.items.get(0));else showList(winner.items,"Ocorrências neste ponto",null);return;}
            if(!temperature||thermal==null||unit()<=0)return;
            double lat=-(centerY+(y-getHeight()/2f)/unit()),lon=wrap(centerX+(x-getWidth()/2f)/unit());
            if(!WorldData.coordinate(lat,lon))return;
            double v=thermal.at(lat,lon);
            if(!Double.isNaN(v))new AlertDialog.Builder(MainActivity.this).setTitle(String.format(Locale.forLanguageTag("pt-BR"),"%.1f °C",v))
                .setMessage("Temperatura estimada pelo NOAA GFS a 2 m.\n"+WorldData.date(thermal.date))
                .setPositiveButton("Fechar",null).show();
        }
    }
}
