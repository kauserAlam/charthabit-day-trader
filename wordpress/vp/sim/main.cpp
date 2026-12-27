#include INC
#include <fstream>
#include <sstream>
#include <iostream>
#include <set>
static std::vector<MqlRates> M1; static long OFF=0;
static const int TFS[]={1,5,15,30,60,240,1440,10080,43200};
datetime floorTf(datetime t,int tf){ if(tf==43200){ time_t x=t; struct tm g; gmtime_r(&x,&g); g.tm_mday=1;g.tm_hour=g.tm_min=g.tm_sec=0; return timegm(&g);} if(tf==10080){ datetime d=t/86400; int wd=(d+4)%7; return (d-wd)*86400; } return t/(tf*60)*(tf*60); }
void feed(const MqlRates&r,datetime m1from,datetime ha,datetime hb){ for(int tf:TFS){ if(tf<(int)T.tf && tf<1440 && (r.time<m1from && tf==1)) continue; if(tf<(int)T.tf && tf<1440 && r.time>=ha && r.time<hb) continue; auto&h=T.h[tf]; datetime t=floorTf(r.time,tf); if(h.empty()||h.back().time!=t){ MqlRates n=r; n.time=t; h.push_back(n);} else { auto&b=h.back(); b.high=std::max(b.high,r.high); b.low=std::min(b.low,r.low); b.close=r.close; b.tick_volume+=r.tick_volume; b.real_volume+=r.real_volume; } } T.now=r.time+59; }
static long dummy=0;
int calc(int prev){ auto&h=T.h[T.tf]; int n=h.size(); Arr<datetime> t; Arr<double> o,hi,l,c; Arr<long> tv,v; Arr<int> sp; t.v.resize(n);o.v.resize(n);hi.v.resize(n);l.v.resize(n);c.v.resize(n);tv.v.resize(n);v.v.resize(n);sp.v.resize(n);
 for(int i=0;i<n;i++){t.v[i]=h[i].time;o.v[i]=h[i].open;hi.v[i]=h[i].high;l.v[i]=h[i].low;c.v[i]=h[i].close;tv.v[i]=h[i].tick_volume;v.v[i]=h[i].real_volume;}
 for(auto*b:gBuf) b->v.resize(n,EMPTY_VALUE); return OnCalculate(n,prev,t,o,hi,l,c,tv,v,sp); }
int main(int ac,char**av){ std::map<std::string,std::string> a; for(int i=1;i<ac;i++){ std::string s=av[i]; auto k=s.find('='); a[s.substr(0,k)]=s.substr(k+1);} auto I=[&](const char*k,long d){return a.count(k)?atol(a[k].c_str()):d;}; auto D=[&](const char*k,double d){return a.count(k)?atof(a[k].c_str()):d;};
 OFF=I("off",7200); std::ifstream f(a["data"]); std::string l; while(std::getline(f,l)){ MqlRates r{}; long rv=0; double t; if(sscanf(l.c_str(),"%lf,%lf,%lf,%lf,%lf,%ld,%ld",&t,&r.open,&r.high,&r.low,&r.close,&r.tick_volume,&rv)>=6){ r.time=(datetime)t+OFF; r.real_volume=rv; M1.push_back(r);} }
 T.tf=(ENUM_TIMEFRAMES)I("tf",15); T.tick=D("tick",0.001); T.digits=I("digits",3); T.noRates=I("norates",0);
 { std::stringstream m(a["missing"]); std::string x; while(std::getline(m,x,',')) T.missing[atoi(x.c_str())]=true; }
 InpRange=(ENUM_VP_RANGE)I("range",1); InpBars=I("bars",200); InpCount=I("count",5); InpFrom=I("from",0)?I("from",0)+OFF:0; InpTo=I("to",0)?I("to",0)+OFF:0; InpRows=I("rows",100); InpTicks=I("ticks",0); InpValueArea=D("va",70); InpSplit=I("split",1); InpSide=(ENUM_VP_SIDE)I("side",0); InpWidth=I("width",30); InpAlerts=I("alerts",0); InpNaked=I("naked",1); InpCarry=I("carry",1); InpTags=I("tags",1); InpInfo=I("info",1);
 datetime until=I("until",4102444800L)+OFF, m1from=I("m1from",0)?I("m1from",0)+OFF:0, ha=I("holea",0)+OFF, hb=I("holeb",0)+OFF, replay=I("replay",0)?I("replay",0)+OFF:0;
 size_t k=0; for(;k<M1.size()&&M1[k].time<until&&(!replay||M1[k].time<replay);k++) feed(M1[k],m1from,ha,hb);
 T.scale=I("scale",3); T.wpx=I("wpx",1280); T.hpx=I("hpx",720);
 auto view=[&](){ T.wbars=T.wpx>>T.scale; int shift=I("shift",0); T.first=std::min((int)T.h[T.tf].size()-1,(int)(T.wbars-1-shift+I("scroll",0))); auto&h=T.h[T.tf]; int n=h.size(); double mx=-1e300,mn=1e300; int right=std::max(0,T.first-T.wbars+1); for(int s=right;s<=T.first;s++){mx=std::max(mx,h[n-1-s].high);mn=std::min(mn,h[n-1-s].low);} double m=(mx-mn)*0.06; T.pmax=mx+m; T.pmin=mn-m; };
 DPI=I("dpi",96); view(); T.ms=1000; int rc=OnInit(); if(rc!=INIT_SUCCEEDED){printf("{\"init\":%d}\n",rc);return 0;}
 int prev=calc(0); long ticks=0;
 if(replay) for(;k<M1.size()&&M1[k].time<until;k++){ feed(M1[k],m1from,ha,hb); view(); T.ms+=60000; prev=calc(prev); ticks++; if(ticks%7==0){T.ms+=600; OnTimer();} }
 if(I("timer",0)) for(int i=0;i<I("timer",0);i++){ T.ms+=2500; if(i==I("arrive",-1)) {T.missing.clear(); T.noRates=false;} OnTimer(); }
 if(a.count("drag")){ OnChartEvent(CHARTEVENT_OBJECT_DRAG,0,0,S("x")); auto n=LineName(S("_from")).s; T.obj.at(n).i[OBJPROP_TIME]=I("drag",0)+OFF; OnChartEvent(CHARTEVENT_OBJECT_DRAG,0,0,string(n)); }
 if(a.count("scroll2")){ T.first+=I("scroll2",0); T.ms+=100; OnChartEvent(CHARTEVENT_CHART_CHANGE,0,0,S("")); }
 printf("{\"n\":%d,\"note\":\"%s\",\"wait\":%d,\"tries\":%d,\"paints\":%ld,\"copies\":%ld,\"vp\":[",g_n,g_note.s.c_str(),(int)g_wait,g_tries,T.paints,T.copies);
 for(int i=0;i<g_n;i++){ auto&p=g_vp[i]; double su=0,sd=0; for(int r=0;r<p.rows;r++){su+=p.up[r]*(r+1);sd+=p.down[r]*(r+1);} printf("%s{\"first\":%lld,\"last\":%lld,\"end\":%lld,\"touch\":%lld,\"rows\":%d,\"poc\":%.8f,\"vah\":%.8f,\"val\":%.8f,\"total\":%.6f,\"bars\":%d,\"whole\":%d,\"tf\":%d,\"up\":%.6f,\"dn\":%.6f}",i?",":"",p.first-OFF,p.last-OFF,p.end?p.end-OFF:0,p.touch?p.touch-OFF:0,p.rows,p.rows?Poc(p):0,p.rows?Vah(p):0,p.rows?Val(p):0,p.total,p.bars,p.whole,p.tf,su,sd); }
 printf("],\"buf\":["); for(size_t b=0;b<gBuf.size();b++){ printf("%s[",b?",":""); int m=std::min<int>(I("nbuf",3),gBuf[b]->v.size()); for(int i=0;i<m;i++){ double x=(*gBuf[b])[i]; if(x==EMPTY_VALUE) printf("%snull",i?",":""); else printf("%s%.8f",i?",":"",x);} printf("]"); }
 printf("],\"alerts\":["); for(size_t i=0;i<T.alerts.size();i++) printf("%s\"%s\"",i?",":"",T.alerts[i].c_str());
 printf("],\"obj\":{"); bool c=false; for(auto&o:T.obj){ printf("%s\"%s\":{\"type\":%d,\"text\":\"%s\",\"x\":%lld,\"y\":%lld,\"w\":%lld,\"h\":%lld,\"bg\":%lld,\"time\":%lld}",c?",":"",o.first.c_str(),o.second.type,o.second.s[OBJPROP_TEXT].c_str(),o.second.i[OBJPROP_XDISTANCE],o.second.i[OBJPROP_YDISTANCE],o.second.i[OBJPROP_XSIZE],o.second.i[OBJPROP_YSIZE],o.second.i[OBJPROP_BGCOLOR],o.second.i[OBJPROP_TIME]); c=true; }
 printf("},\"view\":{\"first\":%d,\"wbars\":%d,\"w\":%d,\"h\":%d,\"scale\":%d,\"max\":%.6f,\"min\":%.6f},\"barsall\":%zu}\n",T.first,T.wbars,T.wpx,T.hpx,T.scale,T.pmax,T.pmin,T.h[T.tf].size());
 if(a.count("img")&&!T.res.empty()){ std::ofstream o(a["img"],std::ios::binary); auto&v=T.res.begin()->second; o.write((char*)v.data(),(size_t)T.resw*T.resh*4); }
 if(a.count("chart")){ std::ofstream o(a["chart"]); auto&h=T.h[T.tf]; for(auto&r:h) o<<r.time-OFF<<','<<std::to_string(r.open)<<','<<std::to_string(r.high)<<','<<std::to_string(r.low)<<','<<std::to_string(r.close)<<'\n'; }
 if(I("switch",0)){ // settings changed: fixed range -> visible chart -> fixed range with other rows -> timeframe change
  auto was=T.obj.at("CHVP6_from").i[OBJPROP_TIME]; auto all=[&](){prev=calc(0);}; auto left=[&](){int c=0; for(auto&o:T.obj) c+=o.second.type==OBJ_VLINE; return c;};
  OnDeinit(REASON_PARAMETERS); if(!T.obj.empty()) return 4; InpRange=VP_VISIBLE; OnInit(); all(); if(left()!=0) return 5;
  OnDeinit(REASON_PARAMETERS); InpRange=VP_FIXED; InpRows=60; OnInit(); all(); if(left()!=2||T.obj.at("CHVP6_from").i[OBJPROP_TIME]!=was) return 6;
  OnDeinit(REASON_CHARTCHANGE); if(left()!=2||T.obj.size()!=2) return 7; OnInit(); all(); if(left()!=2||T.obj.at("CHVP6_from").i[OBJPROP_TIME]!=was) return 8; }
 OnDeinit(REASON_REMOVE); if(!GV.empty()) return 9; if(!T.obj.empty()||!T.res.empty()) { fprintf(stderr,"left behind after removal: %zu objects, %zu pictures\n",T.obj.size(),T.res.size()); return 3; }
 return 0; }
