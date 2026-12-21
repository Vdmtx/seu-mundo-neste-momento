package br.com.vdmtx.smnm;

import android.app.*;
import android.os.Bundle;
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
    static final int NAVY=0xff10233c, INK=0xff183349, BLUE=0xff185d68, BG=0xffeef3f8, MUTED=0xff44596b, WHITE=0xffffffff;
    static final int WRAP=-2,FILL=-1;
    final ExecutorService workers=Executors.newFixedThreadPool(3);
    List<WorldData.Event> events=new ArrayList<>();
    List<WorldData.City> cities=new ArrayList<>();
    EnumSet<WorldData.Kind> kinds=EnumSet.allOf(WorldData.Kind.class);
    WorldData.Thermal thermal;
    TextView status, stats, legend;
    Button mode,show,near,options;
    WorldMap map;
    boolean expert,showEvents,temperature=true,important=false,refreshing=false;
    String network="Abrindo os dados salvos…", eventInfo="Abrindo arquivo…";
    int dp(float v){return Math.round(v*getResources().getDisplayMetrics().density);}
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        getWindow().setStatusBarColor(NAVY);getWindow().setNavigationBarColor(NAVY);
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(BG);
        LinearLayout heading=new LinearLayout(this);heading.setGravity(Gravity.CENTER_VERTICAL);heading.setPadding(dp(14),dp(8),dp(8),dp(8));heading.setBackgroundColor(NAVY);
        LinearLayout titles=new LinearLayout(this);titles.setOrientation(LinearLayout.VERTICAL);
        TextView brand=line("SMNM",23,WHITE,true),sub=line("SEU MUNDO NESTE MOMENTO",9,0xffb7e6df,true);
        titles.addView(brand);titles.addView(sub);heading.addView(titles,new LinearLayout.LayoutParams(0,WRAP,1));
        Button reload=button("Atualizar",false);reload.setOnClickListener(v->refresh());heading.addView(reload,new LinearLayout.LayoutParams(WRAP,dp(44)));
        root.addView(heading);
        LinearLayout actions=row();
        mode=button("Cidadão",false);mode.setOnClickListener(v->{expert=!expert;showEvents=expert;sync();});
        show=button("Ver ocorrências",true);show.setOnClickListener(v->{if(!expert){showEvents=!showEvents;sync();}else showList(filtered(),"Ocorrências",null);});
        near=button("Meu entorno",false);near.setOnClickListener(v->chooseCity());
        for(Button b:new Button[]{mode,show,near}){LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(45),1);lp.setMargins(dp(2),0,dp(2),0);actions.addView(b,lp);}
        root.addView(actions);
        status=line("",11,MUTED,false);status.setPadding(dp(12),0,dp(12),dp(4));status.setMaxLines(3);root.addView(status);
        map=new WorldMap(this);root.addView(map,new LinearLayout.LayoutParams(FILL,0,1));
        LinearLayout feet=row();
        stats=line("",12,INK,true);stats.setPadding(dp(6),0,0,0);feet.addView(stats,new LinearLayout.LayoutParams(0,WRAP,1));
        options=button("Camadas",false);options.setOnClickListener(v->settings());feet.addView(options,new LinearLayout.LayoutParams(WRAP,dp(44)));
        root.addView(feet);
        legend=line("",11,MUTED,false);legend.setPadding(dp(12),0,dp(12),dp(7));root.addView(legend);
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
        Button b=new Button(this);b.setText(s);b.setTextSize(12);b.setAllCaps(false);b.setTextColor(filled?WHITE:INK);
        b.setPadding(dp(4),0,dp(4),0);b.setMinWidth(0);b.setMinimumWidth(0);
        GradientDrawable bg=new GradientDrawable();bg.setColor(filled?BLUE:WHITE);bg.setCornerRadius(dp(7));bg.setStroke(dp(1),0xffbccbd8);
        b.setBackground(new android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(0x360b6992),bg,null));
        return b;
    }
    @Override public void onDestroy(){workers.shutdownNow();super.onDestroy();}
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
        mode.setText(expert?"Especialista":"Cidadão");mode.setContentDescription("Modo "+mode.getText()+". Toque para alternar.");
        show.setText(expert?"Lista de eventos":showEvents?"Ocultar eventos":"Ver ocorrências");
        options.setText(expert?"Filtros e camadas":"Camadas");
        String t=thermal==null?"Temperatura indisponível":"NOAA GFS · "+WorldData.date(thermal.date)+(System.currentTimeMillis()-thermal.date>10*WorldData.HOUR?" · leitura antiga":"");
        status.setText(t+(network.isEmpty()?"":"\n"+network));
        stats.setText(showEvents?filtered().size()+" registros · "+eventInfo:"Mapa de temperatura 2D");
        legend.setText(temperature?"Temperatura estimada a 2 m: azul = frio · vermelho = quente":"Temperatura desligada");
        map.invalidate();
    }
    List<WorldData.Event> filtered(){
        List<WorldData.Event> result=new ArrayList<>();
        for(WorldData.Event e:events)if(!expert||(kinds.contains(e.kind)&&(!important||e.important())))result.add(e);
        return result;
    }
    void settings(){
        String[] labels=expert?new String[]{"Temperatura NOAA","Só prioridade alta","Terremotos","Incêndios","Inundações","Tempestades","Vulcões","Outros"}:new String[]{"Temperatura NOAA"};
        boolean[] b=new boolean[labels.length];b[0]=temperature;
        if(expert){b[1]=important;for(WorldData.Kind k:WorldData.Kind.values())b[k.ordinal()+2]=kinds.contains(k);}
        new AlertDialog.Builder(this).setTitle(expert?"Filtros e camadas":"Camadas do mapa").setMultiChoiceItems(labels,b,(dialog,i,on)->{
            if(i==0)temperature=on;else if(i==1)important=on;else{WorldData.Kind k=WorldData.Kind.values()[i-2];if(on)kinds.add(k);else kinds.remove(k);}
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
        results.setOnItemClickListener((p,v,i,id)->{WorldData.City c=matched.get(i);dialog.dismiss();map.focus(c.lat,c.lon,5);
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
        TextView intro=line(message==null?eventInfo:message,13,MUTED,false);intro.setPadding(dp(4),dp(6),dp(4),dp(8));box.addView(intro);
        ListView list=new ListView(this);box.addView(list,new LinearLayout.LayoutParams(FILL,dp(260)));
        int count=Math.min(100,rows.size());String[] display=new String[count];
        for(int i=0;i<count;i++){WorldData.Event e=rows.get(i);display[i]=e.kind.label+" · "+e.location+"\n"+e.source+" · "+WorldData.date(e.date)+(e.active()?"":" · arquivo");}
        list.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_list_item_1,display));
        AlertDialog dialog=b.setView(box).create();list.setOnItemClickListener((a,view,position,id)->{dialog.dismiss();eventCard(rows.get(position));});dialog.show();
    }
    void eventCard(WorldData.Event e){
        AlertDialog.Builder b=new AlertDialog.Builder(this).setTitle(e.title).setMessage(e.location+"\n"+e.source+" · "+WorldData.date(e.date)+(e.active()?"":" · registro de arquivo")+"\n\n"+e.summary).setNegativeButton("Fechar",null)
            .setNeutralButton("Ver no mapa",(d,w)->{showEvents=true;map.focus(e.lat,e.lon,5);sync();});
        Uri u=Uri.parse(e.url);
        if("https".equalsIgnoreCase(u.getScheme())&&u.getHost()!=null)b.setPositiveButton("Fonte original",(d,w)->{
            try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(ActivityNotFoundException x){Toast.makeText(this,"Não há navegador para abrir a fonte.",Toast.LENGTH_SHORT).show();}
        });
        b.show();
    }
    final class WorldMap extends View {
        final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
        final RectF rect=new RectF(), world=new RectF(-180,-90,180,90);
        List<Path> land=new ArrayList<>();
        final List<Pin> pins=new ArrayList<>();
        float centerX=-18,centerY=-10,zoom=1,pointerX,pointerY,prevX,prevY;
        boolean moved;
        final ScaleGestureDetector scale;
        class Pin {
            final float x,y;final List<WorldData.Event> items=new ArrayList<>();
            Pin(float x,float y,WorldData.Event e){this.x=x;this.y=y;items.add(e);}
        }
        WorldMap(Context ctx){
            super(ctx);setFocusable(true);setClickable(true);setContentDescription("Mapa 2D. Use dois dedos para ampliar. Use Meu entorno para buscar por cidade.");
            scale=new ScaleGestureDetector(ctx,new ScaleGestureDetector.SimpleOnScaleGestureListener(){
                @Override public boolean onScale(ScaleGestureDetector detector){float previous=unit();float x=detector.getFocusX()-getWidth()/2f,y=detector.getFocusY()-getHeight()/2f;
                    zoom=Math.max(1,Math.min(15,zoom*detector.getScaleFactor()));float ratio=1/previous-1/unit();centerX+=x*ratio;centerY+=y*ratio;
                    moved=true;clipCenter();invalidate();return true;}
            });
        }
        void focus(double lat,double lon,float z){centerX=(float)lon;centerY=(float)-lat;zoom=z;clipCenter();invalidate();}
        float unit(){return Math.max(getWidth()/360f,getHeight()/180f)*zoom;}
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
                    paint.setColor(Color.WHITE);paint.setAlpha(218);c.drawBitmap(thermal.bitmap,null,world,paint);paint.setAlpha(255);
                }
                paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(dp(1)/z);paint.setColor(temperature&&thermal!=null?0x8a183349:0xbb607783);
                for(Path p:land)c.drawPath(p,paint);c.restore();
            }
            c.restore();paint.setStyle(Paint.Style.FILL);
            pins.clear();
            if(showEvents){
                Map<Long,Pin> groups=new LinkedHashMap<>();float cell=dp(36);
                for(WorldData.Event e:filtered()){
                    float x=getWidth()/2f+wrap((float)e.lon-centerX)*z,y=getHeight()/2f+((float)-e.lat-centerY)*z;
                    if(x<dp(4)||y<dp(4)||x>getWidth()-dp(4)||y>getHeight()-dp(4))continue;
                    long key=((long)(int)(x/cell)<<32)|((int)(y/cell)&0xffffffffL);
                    Pin p=groups.get(key);if(p==null){p=new Pin(x,y,e);groups.put(key,p);}else p.items.add(e);
                }
                pins.addAll(groups.values());paint.setTypeface(Typeface.create("sans-serif",Typeface.BOLD));paint.setTextSize(dp(12));paint.setTextAlign(Paint.Align.CENTER);
                for(Pin p:pins){WorldData.Event event=p.items.get(0);float r=dp(p.items.size()>1?14:12);
                    paint.setColor(Color.WHITE);c.drawCircle(p.x,p.y,r+dp(2),paint);
                    paint.setColor(p.items.size()>1?NAVY:event.kind.color);c.drawCircle(p.x,p.y,r,paint);
                    paint.setColor(Color.WHITE);c.drawText(p.items.size()>1?""+p.items.size():event.kind.code,p.x,p.y+dp(4),paint);
                }
            }
            paint.setColor(0xeef7fafc);rect.set(dp(6),getHeight()-dp(24),dp(179),getHeight()-dp(5));c.drawRoundRect(rect,dp(4),dp(4),paint);
            paint.setColor(INK);paint.setTypeface(Typeface.DEFAULT);paint.setTextSize(dp(10));paint.setTextAlign(Paint.Align.LEFT);c.drawText("Natural Earth · Toque pra consultar",dp(10),getHeight()-dp(10),paint);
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
            Pin winner=null;double best=dp(23);
            if(showEvents)for(Pin p:pins){double d=Math.hypot(p.x-x,p.y-y);if(d<best){best=d;winner=p;}}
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
