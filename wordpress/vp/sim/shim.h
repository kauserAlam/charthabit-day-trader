// A small stand-in for the MetaTrader functions that the volume profile uses, to run the MQL code on a normal computer.
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <string>
#include <vector>
#include <map>
#include <algorithm>
#include <stdexcept>
typedef long long datetime; typedef unsigned int uint; typedef unsigned char uchar; typedef int color;
struct string { std::string s; string(){} string(const char*c):s(c){} string(const std::string&x):s(x){} };
inline string S(const char*c){return string(c);}
inline string operator+(const string&a,const string&b){return string(a.s+b.s);}
inline string& operator+=(string&a,const string&b){a.s+=b.s;return a;}
inline bool operator==(const string&a,const string&b){return a.s==b.s;}
inline bool operator!=(const string&a,const string&b){return a.s!=b.s;}
inline bool operator<(const string&a,const string&b){return a.s<b.s;}
template<class T> struct Arr{ std::vector<T> v; mutable bool ser=false;
  size_t ix(long i)const{ if(i<0||i>=(long)v.size()) throw std::out_of_range("array out of range"); return ser?v.size()-1-i:i; }
  T&operator[](long i){return v[ix(i)];} const T&operator[](long i)const{return v[ix(i)];} };
template<> struct Arr<bool>;
template<class T> int ArrayResize(Arr<T>&a,long n){ if(n<0) return -1; a.v.resize(n); return (int)n; }
template<class T> int ArraySize(const Arr<T>&a){ return (int)a.v.size(); }
template<class T,class V> int ArrayInitialize(Arr<T>&a,V x){ for(auto&e:a.v) e=(T)x; return (int)a.v.size(); }
template<class T> bool ArraySetAsSeries(const Arr<T>&a,bool f){ a.ser=f; return true; }
template<class A,class B> auto MathMax(A a,B b)->typename std::common_type<A,B>::type{ return a>b?a:b; }
template<class A,class B> auto MathMin(A a,B b)->typename std::common_type<A,B>::type{ return a<b?a:b; }
inline double MathRound(double x){return std::round(x);} inline double MathFloor(double x){return std::floor(x);} inline double MathCeil(double x){return std::ceil(x);} inline double MathAbs(double x){return std::fabs(x);}
#define RGBC(r,g,b) ((r)|((g)<<8)|((b)<<16))
const int clrWhite=0xFFFFFF;
struct MqlRates{ datetime time; double open,high,low,close; long tick_volume; int spread; long real_volume; };
enum ENUM_TIMEFRAMES{PERIOD_CURRENT=0,PERIOD_M1=1,PERIOD_M5=5,PERIOD_M15=15,PERIOD_M30=30,PERIOD_H1=60,PERIOD_H4=240,PERIOD_D1=1440,PERIOD_W1=10080,PERIOD_MN1=43200};
enum{INIT_SUCCEEDED,INIT_FAILED,INIT_PARAMETERS_INCORRECT}; enum{REASON_REMOVE=1,REASON_CHARTCHANGE=3,REASON_PARAMETERS=5};
enum{INDICATOR_DATA,PLOT_DRAW_TYPE,PLOT_LABEL,PLOT_EMPTY_VALUE,DRAW_NONE,INDICATOR_SHORTNAME,INDICATOR_DIGITS};
const double EMPTY_VALUE=1.7976931348623157e308;
enum{CHARTEVENT_CHART_CHANGE=9,CHARTEVENT_OBJECT_DRAG=3,CHARTEVENT_OBJECT_CHANGE=7};
enum{CHART_FIRST_VISIBLE_BAR,CHART_WIDTH_IN_BARS,CHART_WIDTH_IN_PIXELS,CHART_HEIGHT_IN_PIXELS,CHART_SCALE,CHART_PRICE_MAX,CHART_PRICE_MIN};
enum{OBJ_VLINE,OBJ_BITMAP_LABEL,OBJ_EDIT,OBJ_LABEL};
enum{OBJPROP_COLOR,OBJPROP_STYLE,OBJPROP_SELECTABLE,OBJPROP_SELECTED,OBJPROP_TOOLTIP,OBJPROP_TIME,OBJPROP_CORNER,OBJPROP_XDISTANCE,OBJPROP_YDISTANCE,OBJPROP_BACK,OBJPROP_HIDDEN,OBJPROP_BMPFILE,OBJPROP_READONLY,OBJPROP_ALIGN,OBJPROP_FONT,OBJPROP_FONTSIZE,OBJPROP_BGCOLOR,OBJPROP_BORDER_COLOR,OBJPROP_XSIZE,OBJPROP_YSIZE,OBJPROP_TEXT,OBJPROP_ANCHOR};
enum{STYLE_DOT,CORNER_LEFT_UPPER,CORNER_LEFT_LOWER,ANCHOR_LEFT_LOWER,ALIGN_CENTER,COLOR_FORMAT_ARGB_NORMALIZE,TERMINAL_SCREEN_DPI,SYMBOL_BID,SYMBOL_TRADE_TICK_SIZE};
// ---- state of the pretended terminal
struct Term{ std::map<int,std::vector<MqlRates>> h; datetime now=0; double tick=0.01; int digits=2; ENUM_TIMEFRAMES tf=PERIOD_M15; int first=0,wbars=0,wpx=0,hpx=0,scale=3; double pmax=0,pmin=0; uint ms=0;
  std::map<int,bool> missing; bool noRates=false; std::vector<std::string> alerts;
  struct Obj{int type; std::map<int,long long> i; std::map<int,std::string> s;}; std::map<std::string,Obj> obj; std::map<std::string,std::vector<uint>> res; int resw=0,resh=0; long paints=0,copies=0; } T;
#define _Symbol S("XAUUSD")
#define _Period T.tf
#define _Digits T.digits
#define _Point T.tick
inline int PeriodSeconds(ENUM_TIMEFRAMES tf=PERIOD_CURRENT){ return 60*(tf==PERIOD_CURRENT?(int)T.tf:(int)tf); }
inline std::vector<MqlRates>&H(int tf){ return T.h[tf]; }
inline datetime TimeCurrent(){return T.now;} inline uint GetTickCount(){return T.ms;}
inline int iBars(string,ENUM_TIMEFRAMES tf){return (int)H(tf).size();}
inline datetime iTime(string,ENUM_TIMEFRAMES tf,int s){auto&h=H(tf);return s<0||s>=(int)h.size()?0:h[h.size()-1-s].time;}
inline double iClose(string,ENUM_TIMEFRAMES tf,int s){auto&h=H(tf);return s<0||s>=(int)h.size()?0:h[h.size()-1-s].close;}
inline int iBarShift(string,ENUM_TIMEFRAMES tf,datetime t,bool exact=false){auto&h=H(tf); int a=-1; int lo=0,hi=(int)h.size()-1; while(lo<=hi){int m=(lo+hi)/2; if(h[m].time<=t){a=m;lo=m+1;}else hi=m-1;} return a<0?(int)h.size()-1:(int)h.size()-1-a;}
inline int CopyRates(string,ENUM_TIMEFRAMES tf,datetime a,datetime b,Arr<MqlRates>&o){ T.copies++; if(T.noRates||T.missing[tf]) return -1; auto&h=H(tf); o.v.clear(); for(auto it=std::lower_bound(h.begin(),h.end(),a,[](const MqlRates&r,datetime t){return r.time<t;});it!=h.end()&&it->time<=b;++it) o.v.push_back(*it); return (int)o.v.size(); }
inline int CopyTime(string,ENUM_TIMEFRAMES tf,int start,int count,Arr<datetime>&o){ if(T.noRates) return -1; auto&h=H(tf); int n=(int)h.size(); o.v.clear(); for(int k=std::max(0,n-start-count);k<n-start;k++) o.v.push_back(h[k].time); return (int)o.v.size(); }
inline long ChartID(){return 133700000000000001L;} inline void ChartRedraw(long){}
inline long ChartGetInteger(long,int p,int=0){ switch(p){case CHART_FIRST_VISIBLE_BAR:return T.first;case CHART_WIDTH_IN_BARS:return T.wbars;case CHART_WIDTH_IN_PIXELS:return T.wpx;case CHART_HEIGHT_IN_PIXELS:return T.hpx;case CHART_SCALE:return T.scale;} throw std::runtime_error("prop"); }
inline double ChartGetDouble(long,int p,int=0){ return p==CHART_PRICE_MAX?T.pmax:T.pmin; }
inline bool ChartTimePriceToXY(long,int,datetime t,double p,int&x,int&y){ int s=iBarShift(S(""),T.tf,t); x=(T.first-s)*(1<<T.scale)+(1<<T.scale)/2; y=(int)std::round((T.pmax-p)/(T.pmax-T.pmin)*(T.hpx-1)); return x>=0&&x<T.wpx; }
inline double SymbolInfoDouble(string,int p){ if(p==SYMBOL_BID) return iClose(S(""),T.tf,0); return T.tick; }
static int DPI=96; inline long TerminalInfoInteger(int){return DPI;}
inline string IntegerToString(long long v){return string(std::to_string(v));}
inline string DoubleToString(double v,int d){char b[64];snprintf(b,64,"%.*f",d,v);return string(b);}
inline int StringLen(const string&a){return (int)a.s.size();} inline string StringSubstr(const string&a,int p,int n=-1){return string(a.s.substr(p,n<0?std::string::npos:n));}
inline string EnumToString(ENUM_TIMEFRAMES tf){ std::map<int,const char*> m={{1,"PERIOD_M1"},{5,"PERIOD_M5"},{15,"PERIOD_M15"},{30,"PERIOD_M30"},{60,"PERIOD_H1"},{240,"PERIOD_H4"},{1440,"PERIOD_D1"},{10080,"PERIOD_W1"},{43200,"PERIOD_MN1"}}; return string(m[tf]); }
inline uint ColorToARGB(color c,uchar a){ return ((uint)a<<24)|((c&255)<<16)|(c&0xFF00)|((c>>16)&255); }
inline bool ResourceCreate(const string&n,const Arr<uint>&d,uint w,uint h,uint,uint,uint dw,int){ if(n.s.size()>63) throw std::runtime_error("resource name too long"); if((size_t)w*h>d.v.size()||dw!=w) return false; T.res[n.s]=d.v; T.resw=w; T.resh=h; T.paints++; return true; }
inline bool ResourceFree(const string&n){return T.res.erase(n.s)>0;}
inline int ObjectFind(long,const string&n){return T.obj.count(n.s)?0:-1;}
inline bool ObjectCreate(long,const string&n,int t,int,datetime tm,double){ if(T.obj.count(n.s)) return false; T.obj[n.s].type=t; T.obj[n.s].i[OBJPROP_TIME]=tm; return true; }
inline bool ObjectDelete(long,const string&n){return T.obj.erase(n.s)>0;}
inline bool ObjectSetInteger(long,const string&n,int p,long long v){ if(!T.obj.count(n.s)) throw std::runtime_error("no object "+n.s); T.obj[n.s].i[p]=v; return true; }
inline long long ObjectGetInteger(long,const string&n,int p){return T.obj.at(n.s).i[p];}
inline bool ObjectSetString(long,const string&n,int p,const string&v){ if(p==OBJPROP_TEXT&&v.s.size()>63) throw std::runtime_error("text longer than 63: "+v.s); T.obj.at(n.s).s[p]=v.s; return true; }
inline bool ObjectSetString(long c,const string&n,int p,int,const string&v){return ObjectSetString(c,n,p,v);}
inline void EventSetMillisecondTimer(int){} inline void EventKillTimer(){}
inline void Alert(const string&a){T.alerts.push_back(a.s);} inline void Print(const string&a){printf("print: %s\n",a.s.c_str());} inline bool SendNotification(const string&){return true;}
static std::vector<Arr<double>*> gBuf;
inline bool SetIndexBuffer(int i,Arr<double>&b,int=0){ if((int)gBuf.size()<=i) gBuf.resize(i+1); gBuf[i]=&b; return true; }
template<class V> bool PlotIndexSetInteger(int,int,V){return true;} inline bool PlotIndexSetString(int,int,const string&){return true;} inline bool PlotIndexSetDouble(int,int,double){return true;}
inline bool IndicatorSetString(int,const string&){return true;} inline bool IndicatorSetInteger(int,int){return true;} inline void IndicatorShortName(const string&){} inline void IndicatorDigits(int){}
inline void SetIndexStyle(int,int){} inline void SetIndexLabel(int,const string&){} inline void SetIndexEmptyValue(int,double){}
static std::map<std::string,double> GV; inline datetime GlobalVariableSet(const string&n,double v){ if(n.s.size()>63) throw std::runtime_error("name"); GV[n.s]=v; return 1; } inline bool GlobalVariableCheck(const string&n){return GV.count(n.s)>0;} inline double GlobalVariableGet(const string&n){return GV[n.s];} inline bool GlobalVariableDel(const string&n){return GV.erase(n.s)>0;}
