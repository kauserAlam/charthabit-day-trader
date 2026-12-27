//+------------------------------------------------------------------+
//| ChartHabit Volume Profile                                        |
//| Free and open source (MIT licence). https://charthabit.com       |
//| Volume at price for the visible chart, the last bars, each day,  |
//| week or month, from an anchor on or between two lines, with the  |
//| point of control (POC) and the value area.                       |
//+------------------------------------------------------------------+
#property copyright "ChartHabit"
#property link      "https://charthabit.com"
#property version   "1.00"
#ifdef __MQL4__
#property strict
#endif
#property description "Volume profile with point of control and value area."
#property description "Buffers for robots: 0 POC, 1 VAH, 2 VAL of the profile on the chart,"
#property description "3 POC, 4 VAH, 5 VAL of the last finished day, week or month."
#property indicator_chart_window
#property indicator_buffers 6
#ifdef __MQL5__
#property indicator_plots   6
#endif

enum ENUM_VP_RANGE
  {
   VP_VISIBLE,          // Visible chart
   VP_BARS,             // Last bars
   VP_DAY,              // Each day
   VP_WEEK,             // Each week
   VP_MONTH,            // Each month
   VP_ANCHOR,           // Anchored: from a line or date
   VP_FIXED             // Fixed range: between two lines or dates
  };
enum ENUM_VP_SIDE
  {
   VP_RIGHT,            // Right edge
   VP_LEFT              // Left edge
  };
#ifdef __MQL5__
enum ENUM_VP_VOLUME
  {
   VP_AUTO,             // Real volume if the broker has it, else ticks
   VP_TICKS             // Tick volume
  };
#endif

#ifdef __MQL5__
input group "Range"
#endif
input ENUM_VP_RANGE  InpRange     = VP_VISIBLE;      // Volume profile of
input int            InpBars      = 200;             // Last bars: how many
input int            InpCount     = 5;               // Each day, week, month: how many
input datetime       InpFrom      = 0;               // From (1970 = a line on the chart you can drag)
input datetime       InpTo        = 0;               // To (1970 = a line on the chart you can drag)
#ifdef __MQL5__
input group "Profile"
input ENUM_VP_VOLUME InpVolume    = VP_AUTO;         // Volume
#endif
input int            InpRows      = 100;             // Rows
input int            InpTicks     = 0;               // Or ticks per row, 0 = off
input double         InpValueArea = 70.0;            // Value area, % of the volume
input bool           InpSplit     = true;            // Split into up and down volume
input ENUM_VP_SIDE   InpSide      = VP_RIGHT;        // Place of a single profile
input int            InpWidth     = 30;              // Width, % of the range
input color          InpUp        = C'47,128,237';   // Up volume
input color          InpDown      = C'242,153,74';   // Down volume
input int            InpOpacityIn = 65;              // Opacity in the value area, %
input int            InpOpacityOut= 30;              // Opacity outside of it, %
#ifdef __MQL5__
input group "Levels"
#endif
input bool           InpShowPoc   = true;            // Show the POC
input color          InpPoc       = C'235,87,87';    // POC colour
input bool           InpShowVa    = true;            // Show the value area high and low
input color          InpVa        = C'130,142,160';  // Value area colour
input bool           InpNaked     = true;            // Extend old POCs until price touches them
input bool           InpCarry     = true;            // Carry the last finished value area on
input bool           InpTags      = true;            // Price tags at the right edge
input bool           InpInfo      = true;            // Info lines
#ifdef __MQL5__
input group "Alerts, on closed bars"
#endif
input bool           InpAlerts    = false;           // Alert: POC crossed, value area left or entered
input bool           InpPush      = false;           // Send the alerts to your phone too

#define VP_MAX_SMALL 20000        // smaller bars per profile, one-minute bars when they fit
#define VP_MAX_ROWS  500

struct VpProfile
  {
   datetime          first;       // open time of its first chart bar
   datetime          last;        // open time of its last chart bar
   datetime          end;         // first moment after it, 0 while it is running
   datetime          touch;       // chart bar in which price came back to the POC, 0 = not yet
   datetime          seen;        // chart bars up to here were searched for that
   double            low;         // lower edge of the lowest row
   double            step;        // height of a row
   int               rows;
   int               poc;
   int               vah;
   int               val;
   double            total;
   int               bars;        // chart bars in it
   int               whole;       // chart bars counted as one piece, because the smaller bars were missing
   int               tf;          // minutes of the smaller bars, 0 = chart bars only
   bool              real;        // real volume or ticks
   double            up[];
   double            down[];
  };

VpProfile       g_vp[];           // the newest first
int             g_n        = 0;
ENUM_TIMEFRAMES g_tf[7]    = {PERIOD_M1, PERIOD_M5, PERIOD_M15, PERIOD_M30, PERIOD_H1, PERIOD_H4, PERIOD_D1};
ENUM_TIMEFRAMES g_period   = PERIOD_M1;
string          g_id       = "";
string          g_res      = "";
string          g_note     = "";
double          g_tick     = 0.0;
bool            g_multi    = false;
bool            g_real     = false;
bool            g_wait     = false;   // finer bars may still be on their way from the server
int             g_tries    = 0;
bool            g_fresh    = false;   // ticks came in since the last calculation
uint            g_time     = 0;       // of the last calculation, milliseconds
datetime        g_bar      = 0;
double          g_now[3];             // levels now: POC, VAH, VAL
double          g_known[3];           // levels at the close of the bar before

uint            g_px[];               // the picture
int             g_all[], g_part[], g_in[];
int             g_w = 0, g_h = 0, g_first = 0, g_width = 0;
double          g_max = 0.0, g_min = 0.0, g_x0 = 0.0, g_bw = 1.0;

double BufPoc[], BufVah[], BufVal[], BufPrevPoc[], BufPrevVah[], BufPrevVal[];

//+------------------------------------------------------------------+
int OnInit()
  {
   if(InpRows < 2 || InpBars < 2 || InpCount < 1 || InpTicks < 0 || InpValueArea <= 0.0 || InpValueArea > 100.0 || InpWidth < 1)
     {
      Print("Volume profile: please check the settings.");
      return(INIT_PARAMETERS_INCORRECT);
     }
#ifdef __MQL5__
   SetIndexBuffer(0, BufPoc, INDICATOR_DATA);
   SetIndexBuffer(1, BufVah, INDICATOR_DATA);
   SetIndexBuffer(2, BufVal, INDICATOR_DATA);
   SetIndexBuffer(3, BufPrevPoc, INDICATOR_DATA);
   SetIndexBuffer(4, BufPrevVah, INDICATOR_DATA);
   SetIndexBuffer(5, BufPrevVal, INDICATOR_DATA);
#else
   SetIndexBuffer(0, BufPoc);
   SetIndexBuffer(1, BufVah);
   SetIndexBuffer(2, BufVal);
   SetIndexBuffer(3, BufPrevPoc);
   SetIndexBuffer(4, BufPrevVah);
   SetIndexBuffer(5, BufPrevVal);
#endif
   string names[6] = {"POC", "VAH", "VAL", "Last finished POC", "Last finished VAH", "Last finished VAL"};
   for(int i = 0; i < 6; i++)
     {
#ifdef __MQL5__
      PlotIndexSetInteger(i, PLOT_DRAW_TYPE, DRAW_NONE);
      PlotIndexSetString(i, PLOT_LABEL, names[i]);
      PlotIndexSetDouble(i, PLOT_EMPTY_VALUE, EMPTY_VALUE);
#else
      SetIndexStyle(i, DRAW_NONE);
      SetIndexLabel(i, names[i]);
      SetIndexEmptyValue(i, EMPTY_VALUE);
#endif
     }
   ArraySetAsSeries(BufPoc, true);
   ArraySetAsSeries(BufVah, true);
   ArraySetAsSeries(BufVal, true);
   ArraySetAsSeries(BufPrevPoc, true);
   ArraySetAsSeries(BufPrevVah, true);
   ArraySetAsSeries(BufPrevVal, true);
#ifdef __MQL5__
   IndicatorSetString(INDICATOR_SHORTNAME, "Volume Profile");
   IndicatorSetInteger(INDICATOR_DIGITS, _Digits);
#else
   IndicatorShortName("Volume Profile");
   IndicatorDigits(_Digits);
#endif
   g_period = (ENUM_TIMEFRAMES)_Period;
   g_multi = (InpRange == VP_DAY || InpRange == VP_WEEK || InpRange == VP_MONTH);
   g_tick = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   if(g_tick <= 0.0)
      g_tick = _Point;
   g_id = "CHVP" + IntegerToString((int)InpRange) + "_" + IntegerToString(InpBars) + "_" + IntegerToString(InpCount) + "_" + IntegerToString(InpRows);
   g_res = "::" + g_id + "_" + IntegerToString(ChartID());
   g_n = 0;
   g_bar = 0;
   g_tries = 0;
   for(int k = 0; k < 3; k++)
     {
      g_now[k] = 0.0;
      g_known[k] = 0.0;
     }
   EventSetMillisecondTimer(250);
   return(INIT_SUCCEEDED);
  }

//+------------------------------------------------------------------+
void OnDeinit(const int reason)
  {
   EventKillTimer();
   ObjectDelete(0, g_id + "_img");
   ObjectDelete(0, g_id + "_poc");
   ObjectDelete(0, g_id + "_vah");
   ObjectDelete(0, g_id + "_val");
   ObjectDelete(0, g_id + "_i1");
   ObjectDelete(0, g_id + "_i2");
   ObjectDelete(0, g_id + "_i3");
   DropLine("_from", reason);
   DropLine("_to", reason);
   ResourceFree(g_res);
   ChartRedraw(0);
  }

//+------------------------------------------------------------------+
//| The lines you can drag. They stay when you change the timeframe, |
//| and come back to the same place when you change the settings.    |
//+------------------------------------------------------------------+
string LineName(const string tail)
  {
   return("CHVP" + IntegerToString((int)InpRange) + tail);
  }

string LineMemory(const string tail)
  {
   return(LineName(tail) + "_" + IntegerToString(ChartID()));
  }

void DropLine(const string tail, const int reason)
  {
   string name = LineName(tail);
   if((reason != REASON_REMOVE && reason != REASON_PARAMETERS) || ObjectFind(0, name) < 0)
      return;
   if(reason == REASON_PARAMETERS)
      GlobalVariableSet(LineMemory(tail), (double)ObjectGetInteger(0, name, OBJPROP_TIME));
   else
      GlobalVariableDel(LineMemory(tail));
   ObjectDelete(0, name);
  }

datetime LineTime(const string tail, const int shift)
  {
   string name = LineName(tail);
   if(ObjectFind(0, name) < 0)
     {
      datetime t = iTime(_Symbol, g_period, MathMax(0, shift));
      if(GlobalVariableCheck(LineMemory(tail)))
         t = (datetime)GlobalVariableGet(LineMemory(tail));
      ObjectCreate(0, name, OBJ_VLINE, 0, t, 0.0);
      ObjectSetInteger(0, name, OBJPROP_COLOR, InpVa);
      ObjectSetInteger(0, name, OBJPROP_STYLE, STYLE_DOT);
      ObjectSetInteger(0, name, OBJPROP_SELECTABLE, true);
      ObjectSetInteger(0, name, OBJPROP_SELECTED, true);
      ObjectSetString(0, name, OBJPROP_TOOLTIP, "Volume profile: drag this line");
     }
   return((datetime)ObjectGetInteger(0, name, OBJPROP_TIME));
  }

//+------------------------------------------------------------------+
int OnCalculate(const int rates_total,
                const int prev_calculated,
                const datetime &time[],
                const double &open[],
                const double &high[],
                const double &low[],
                const double &close[],
                const long &tick_volume[],
                const long &volume[],
                const int &spread[])
  {
   if(rates_total < 10)
      return(0);
   ArraySetAsSeries(time, true);
   ArraySetAsSeries(close, true);
   int fresh = rates_total - prev_calculated;
   if(prev_calculated <= 0 || fresh > 1)
      fresh = rates_total;
   for(int i = 0; i < fresh; i++)
     {
      BufPoc[i] = EMPTY_VALUE;
      BufVah[i] = EMPTY_VALUE;
      BufVal[i] = EMPTY_VALUE;
      BufPrevPoc[i] = EMPTY_VALUE;
      BufPrevVah[i] = EMPTY_VALUE;
      BufPrevVal[i] = EMPTY_VALUE;
     }
   bool newBar = (time[0] != g_bar);
   if(newBar)
     {
      if(g_bar != 0 && time[1] == g_bar)
         Signals(close[1], close[2]);
      for(int k = 0; k < 3; k++)
         g_known[k] = g_now[k];
      g_bar = time[0];
     }
   g_fresh = true;
   if(newBar || fresh > 1 || GetTickCount() - g_time >= 500)
      Update(fresh > 1);
   return(rates_total);
  }

//+------------------------------------------------------------------+
void OnTimer()
  {
   if(g_wait && g_tries < 30 && GetTickCount() - g_time > 2000)
     {
      g_tries++;
      Update(true);
      return;
     }
   if(g_fresh && GetTickCount() - g_time >= 500)
     {
      Update(false);
      return;
     }
   View();
  }

//+------------------------------------------------------------------+
void OnChartEvent(const int id, const long &lparam, const double &dparam, const string &sparam)
  {
   if(id == CHARTEVENT_CHART_CHANGE)
      View();
   if((id == CHARTEVENT_OBJECT_DRAG || id == CHARTEVENT_OBJECT_CHANGE) && (sparam == LineName("_from") || sparam == LineName("_to")))
     {
      g_tries = 0;
      Update(true);
     }
  }

//+------------------------------------------------------------------+
//| Scrolled, zoomed or resized: draw again                          |
//+------------------------------------------------------------------+
void View()
  {
   int first = (int)ChartGetInteger(0, CHART_FIRST_VISIBLE_BAR);
   int width = (int)ChartGetInteger(0, CHART_WIDTH_IN_BARS);
   bool moved = (first != g_first || width != g_width);
   if(!moved && (int)ChartGetInteger(0, CHART_WIDTH_IN_PIXELS) == g_w && (int)ChartGetInteger(0, CHART_HEIGHT_IN_PIXELS) == g_h &&
      ChartGetDouble(0, CHART_PRICE_MAX) == g_max && ChartGetDouble(0, CHART_PRICE_MIN) == g_min)
      return;
   if(moved && InpRange == VP_VISIBLE)
     {
      g_tries = 0;
      Update(true);
     }
   else
      Paint();
  }

//+------------------------------------------------------------------+
//| Calculate, fill the buffers, draw                                |
//+------------------------------------------------------------------+
void Update(const bool all)
  {
   g_time = GetTickCount();
   g_fresh = false;
   if(all)
      g_wait = false;
   g_note = "";
   if(g_multi)
      ComputePeriods(all);
   else
      ComputeOne();
   Levels();
   Paint();
  }

//+------------------------------------------------------------------+
//| Visible chart, last bars, anchored or fixed range                |
//+------------------------------------------------------------------+
void ComputeOne()
  {
   int bars = iBars(_Symbol, g_period);
   datetime from = 0, end = 0;
   int first = (int)ChartGetInteger(0, CHART_FIRST_VISIBLE_BAR);
   int width = (int)ChartGetInteger(0, CHART_WIDTH_IN_BARS);
   if(first > bars - 1)
      first = bars - 1;
   if(first < 0)
      first = 0;
   int right = MathMax(0, first - width + 1);
   if(InpRange == VP_VISIBLE)
     {
      from = iTime(_Symbol, g_period, first);
      if(right > 0)
         end = iTime(_Symbol, g_period, right - 1);
     }
   if(InpRange == VP_BARS)
      from = iTime(_Symbol, g_period, MathMin(InpBars, bars) - 1);
   if(InpRange == VP_ANCHOR || InpRange == VP_FIXED)
      from = (InpFrom > 0 ? InpFrom : LineTime("_from", first - (first - right) / 4));
   if(InpRange == VP_FIXED)
     {
      end = (InpTo > 0 ? InpTo : LineTime("_to", first - (first - right) * 3 / 4));
      if(end < from)
        {
         datetime swap = from;
         from = end;
         end = swap;
        }
     }
   if(ArraySize(g_vp) != 1)
      ArrayResize(g_vp, 1);
   g_n = 0;
   if(from <= 0)
      g_wait = true;
   else
      if(Build(g_vp[0], from, end))
         g_n = 1;
   if(g_n == 0)
      g_note = (g_wait ? "Volume profile: waiting for price history" : "Volume profile: no volume in this range");
  }

//+------------------------------------------------------------------+
//| One profile per day, week or month                               |
//+------------------------------------------------------------------+
void ComputePeriods(const bool all)
  {
   ENUM_TIMEFRAMES tf = (InpRange == VP_DAY ? PERIOD_D1 : InpRange == VP_WEEK ? PERIOD_W1 : PERIOD_MN1);
   if(PeriodSeconds() >= PeriodSeconds(tf))
     {
      g_n = 0;
      g_note = "Volume profile: this setting needs a smaller chart timeframe";
      return;
     }
   datetime t[];
   int n = CopyTime(_Symbol, tf, 0, InpCount, t);
   if(n <= 0)
     {
      g_n = 0;
      g_wait = true;
      g_note = "Volume profile: waiting for price history";
      return;
     }
   bool again = (all || g_n != n || g_vp[0].first < t[n - 1]);
   if(again)
     {
      ArrayResize(g_vp, n);
      g_n = n;
      for(int k = n - 1; k > 0; k--)
         Build(g_vp[k], t[n - 1 - k], t[n - k]);
     }
   if(!Build(g_vp[0], t[n - 1], 0))
      g_note = "Volume profile: waiting for price history";
   for(int k = 1; k < g_n; k++)
      Touch(g_vp[k]);
  }

//+------------------------------------------------------------------+
//| Tick volume, or real volume where the broker has it              |
//+------------------------------------------------------------------+
double Vol(const MqlRates &r)
  {
#ifdef __MQL5__
   if(g_real)
      return((double)r.real_volume);
#endif
   return((double)r.tick_volume);
  }

//+------------------------------------------------------------------+
//| Smaller bars, from the finest timeframe that reaches the start   |
//+------------------------------------------------------------------+
int LoadSmall(const datetime from, const datetime stop, const datetime last, const datetime second, MqlRates &small[], int &count)
  {
   count = 0;
   double minutes = double(last - from) / 60.0 + PeriodSeconds() / 60.0;
   int i = 0;
   while(i < 6 && minutes * 60.0 / PeriodSeconds(g_tf[i]) > VP_MAX_SMALL)
      i++;
   for(; i < 7; i++)
     {
      if(PeriodSeconds(g_tf[i]) >= PeriodSeconds())
         break;
      int n = CopyRates(_Symbol, g_tf[i], from, stop, small);
      if(n > 0 && small[0].time < second)
        {
         count = n;
         return(PeriodSeconds(g_tf[i]) / 60);
        }
      g_wait = true;
     }
   return(0);
  }

//+------------------------------------------------------------------+
//| Range and volume of one bar                                      |
//+------------------------------------------------------------------+
void Add(const MqlRates &r, const double before, double &h[], double &l[], double &u[], double &d[], int &n)
  {
   double v = Vol(r);
   if(v <= 0.0 || r.high < r.low)
      return;
   double up = v * 0.5;
   if(r.close > r.open || (r.close == r.open && r.close > before))
      up = v;
   if(r.close < r.open || (r.close == r.open && r.close < before))
      up = 0.0;
   h[n] = r.high;
   l[n] = r.low;
   u[n] = up;
   d[n] = v - up;
   n++;
  }

//+------------------------------------------------------------------+
//| The profile of the chart bars that open from 'from' to 'end'     |
//+------------------------------------------------------------------+
bool Build(VpProfile &p, const datetime from, const datetime end)
  {
   p.rows = 0;
   p.first = from;
   p.end = end;
   p.touch = 0;
   p.seen = end;
   p.total = 0.0;
   MqlRates big[], small[];
   datetime stop = (end > 0 ? end - 1 : TimeCurrent() + 100 * 86400);
   int nb = CopyRates(_Symbol, g_period, from, stop, big);
   if(nb <= 0)
     {
      g_wait = true;
      return(false);
     }
   p.first = big[0].time;
   p.last = big[nb - 1].time;
   p.bars = nb;
   p.whole = 0;
   if(end > 0)
     {
      // whole chart bars: up to the moment before the next one opens
      int after = iBarShift(_Symbol, g_period, p.last) - 1;
      stop = (after >= 0 ? iTime(_Symbol, g_period, after) - 1 : TimeCurrent() + 100 * 86400);
     }
   g_real = false;
#ifdef __MQL5__
   if(InpVolume == VP_AUTO)
     {
      int with = 0;
      for(int i = 0; i < nb; i++)
         if(big[i].real_volume > 0)
            with++;
      g_real = (with > nb * 0.9);
     }
#endif
   p.real = g_real;
   int ns = 0;
   p.tf = LoadSmall(p.first, stop, p.last, (nb > 1 ? big[1].time : stop + 1), small, ns);
   double h[], l[], u[], d[];
   ArrayResize(h, ns + nb);
   ArrayResize(l, ns + nb);
   ArrayResize(u, ns + nb);
   ArrayResize(d, ns + nb);
   int n = 0, j = 0;
   int s0 = iBarShift(_Symbol, g_period, big[0].time);
   double before = (s0 + 1 < iBars(_Symbol, g_period) ? iClose(_Symbol, g_period, s0 + 1) : big[0].open);
   for(int i = 0; i < nb; i++)
     {
      datetime next = (i < nb - 1 ? big[i + 1].time : stop + 1);
      int j0 = j;
      double sum = 0.0;
      while(j < ns && small[j].time < next)
        {
         sum += Vol(small[j]);
         j++;
        }
      bool running = (end == 0 && i == nb - 1);
      if(j > j0 && (running || sum >= 0.8 * Vol(big[i])))
        {
         for(int k = j0; k < j; k++)
            Add(small[k], (k > j0 ? small[k - 1].close : before), h, l, u, d, n);
        }
      else
        {
         // smaller bars are missing here: the chart bar counts as one piece, no volume is lost
         Add(big[i], before, h, l, u, d, n);
         if(Vol(big[i]) > 0.0)
            p.whole++;
        }
      before = big[i].close;
     }
   if(n == 0)
      return(false);
   double hi = h[0], lo = l[0];
   for(int i = 1; i < n; i++)
     {
      if(h[i] > hi)
         hi = h[i];
      if(l[i] < lo)
         lo = l[i];
     }
   // every bar spreads its volume evenly over the prices from its low to its high, each price is one tick wide
   double half = g_tick / 2.0;
   hi += half;
   lo -= half;
   int rows = MathMin(InpRows, VP_MAX_ROWS);
   double step = (hi - lo) / rows;
   if(InpTicks > 0)
     {
      step = InpTicks * g_tick;
      while((hi - lo) / step > VP_MAX_ROWS)
         step *= 2.0;
      lo = MathFloor((lo + half) / step + 0.000001) * step - half;
      rows = (int)MathCeil((hi - lo) / step - 0.000001);
     }
   ArrayResize(p.up, rows);
   ArrayResize(p.down, rows);
   ArrayInitialize(p.up, 0.0);
   ArrayInitialize(p.down, 0.0);
   for(int i = 0; i < n; i++)
     {
      double top = h[i] + half, bottom = l[i] - half;
      int a = MathMax(0, MathMin(rows - 1, (int)((bottom - lo) / step)));
      int b = MathMax(a, MathMin(rows - 1, (int)((top - lo) / step)));
      if(a == b)
        {
         p.up[a] += u[i];
         p.down[a] += d[i];
         continue;
        }
      for(int r = a; r <= b; r++)
        {
         double part = (MathMin(top, lo + (r + 1) * step) - MathMax(bottom, lo + r * step)) / (top - bottom);
         if(part > 0.0)
           {
            p.up[r] += u[i] * part;
            p.down[r] += d[i] * part;
           }
        }
     }
   // POC: the row with the most volume, of equal rows the one closer to the middle
   double best = -1.0, total = 0.0, middle = (rows - 1) / 2.0;
   int poc = 0;
   for(int r = 0; r < rows; r++)
     {
      double t = p.up[r] + p.down[r];
      total += t;
      if(t > best || (t == best && MathAbs(r - middle) < MathAbs(poc - middle)))
        {
         best = t;
         poc = r;
        }
     }
   // value area: from the POC outwards, always the bigger of the next row above and the next row below
   int up = poc, down = poc;
   double sum = best, goal = total * InpValueArea / 100.0;
   while(sum < goal && (up < rows - 1 || down > 0))
     {
      double above = (up < rows - 1 ? p.up[up + 1] + p.down[up + 1] : -1.0);
      double below = (down > 0 ? p.up[down - 1] + p.down[down - 1] : -1.0);
      if(above >= below)
        {
         up++;
         sum += above;
        }
      else
        {
         down--;
         sum += below;
        }
     }
   p.low = lo;
   p.step = step;
   p.rows = rows;
   p.poc = poc;
   p.vah = up;
   p.val = down;
   p.total = total;
   return(true);
  }

double Poc(const VpProfile &p) { return(p.low + (p.poc + 0.5) * p.step); }
double Vah(const VpProfile &p) { return(p.low + (p.vah + 1) * p.step - g_tick / 2.0); }
double Val(const VpProfile &p) { return(p.low + p.val * p.step + g_tick / 2.0); }

//+------------------------------------------------------------------+
//| Has price come back to the POC of a finished period?             |
//+------------------------------------------------------------------+
void Touch(VpProfile &p)
  {
   if(p.rows == 0 || p.touch > 0 || p.end == 0)
      return;
   MqlRates r[];
   int n = CopyRates(_Symbol, g_period, p.seen, TimeCurrent() + 100 * 86400, r);
   double poc = Poc(p);
   for(int i = 0; i < n; i++)
     {
      if(r[i].low <= poc && r[i].high >= poc)
        {
         p.touch = r[i].time;
         return;
        }
      p.seen = r[i].time;
     }
  }

//+------------------------------------------------------------------+
//| Levels for the alerts and the buffers                            |
//+------------------------------------------------------------------+
void Levels()
  {
   int s = (g_multi ? 1 : 0);
   bool ok = (g_n > s && g_vp[s].rows > 0);
   g_now[0] = (ok ? Poc(g_vp[s]) : 0.0);
   g_now[1] = (ok ? Vah(g_vp[s]) : 0.0);
   g_now[2] = (ok ? Val(g_vp[s]) : 0.0);
   int size = ArraySize(BufPoc);
   if(size == 0)
      return;
   if(g_n > 0 && g_vp[0].rows > 0)
     {
      BufPoc[0] = Poc(g_vp[0]);
      BufVah[0] = Vah(g_vp[0]);
      BufVal[0] = Val(g_vp[0]);
     }
   if(!g_multi)
      return;
   for(int k = 0; k < g_n - 1; k++)
     {
      if(g_vp[k].rows == 0 || g_vp[k + 1].rows == 0)
         continue;
      int a = iBarShift(_Symbol, g_period, g_vp[k].first), b = iBarShift(_Symbol, g_period, g_vp[k].last);
      double poc = Poc(g_vp[k + 1]), vah = Vah(g_vp[k + 1]), val = Val(g_vp[k + 1]);
      for(int i = MathMax(0, b); i <= a && i < size; i++)
        {
         BufPrevPoc[i] = poc;
         BufPrevVah[i] = vah;
         BufPrevVal[i] = val;
        }
     }
  }

//+------------------------------------------------------------------+
//| Alerts, with the levels known at the close of the bar before     |
//+------------------------------------------------------------------+
void Signals(const double now, const double before)
  {
   if(!InpAlerts || g_known[0] <= 0.0)
      return;
   string what = "";
   if((now > g_known[0] && before <= g_known[0]) || (now < g_known[0] && before >= g_known[0]))
      what = "crossed the POC " + DoubleToString(g_known[0], _Digits);
   bool inside = (now <= g_known[1] && now >= g_known[2]), was = (before <= g_known[1] && before >= g_known[2]);
   if(inside != was)
      what += (what == "" ? "" : ", ") + (inside ? "is back in the value area " : "left the value area ") +
              DoubleToString(g_known[2], _Digits) + " to " + DoubleToString(g_known[1], _Digits);
   if(what == "")
      return;
   string text = _Symbol + " " + TfName(g_period) + ": close " + DoubleToString(now, _Digits) + " " + what;
   Alert(text);
   if(InpPush)
      SendNotification(text);
  }

string TfName(const ENUM_TIMEFRAMES tf) { return(StringSubstr(EnumToString(tf), 7)); }

//+------------------------------------------------------------------+
//| The picture                                                      |
//+------------------------------------------------------------------+
int X(const datetime t)
  {
   return((int)MathRound(g_x0 + (g_first - iBarShift(_Symbol, g_period, t)) * g_bw - g_bw / 2.0));
  }

int Y(const double price)
  {
   double y = (g_max - price) / (g_max - g_min) * (g_h - 1);
   return((int)MathRound(MathMax(-30000.0, MathMin(30000.0, y))));
  }

uint Argb(const color c, const int opacity)
  {
   return(ColorToARGB(c, (uchar)MathRound(MathMax(0, MathMin(100, opacity)) * 2.55)));
  }

void Fill(const int y, int x1, int x2, const uint c)
  {
   if(y < 0 || y >= g_h)
      return;
   x1 = MathMax(0, x1);
   x2 = MathMin(g_w, x2);
   int row = y * g_w;
   for(int x = x1; x < x2; x++)
      g_px[row + x] = c;
  }

void Line(const double price, const int x1, const int x2, const color c, const bool solid)
  {
   int y = Y(price);
   uint argb = Argb(c, 100);
   if(solid)
     {
      Fill(y, x1, x2, argb);
      Fill(y + 1, x1, x2, argb);
      return;
     }
   for(int x = MathMax(0, x1); x < x2 && x < g_w; x += 9)
      Fill(y, x, MathMin(x + 5, x2), argb);
  }

//--- rows from 'base' to the right (dir 1) or to the left (dir -1), the POC row is 'len' pixels long
void Rows(const VpProfile &p, const int base, const int dir, const int len)
  {
   double big = p.up[p.poc] + p.down[p.poc];
   if(big <= 0.0)
      return;
   ArrayInitialize(g_all, 0);
   for(int r = 0; r < p.rows; r++)
     {
      int all = (int)MathRound((p.up[r] + p.down[r]) / big * len);
      int part = (InpSplit ? (int)MathRound(p.up[r] / big * len) : all);
      int y1 = Y(p.low + (r + 1) * p.step), y2 = Y(p.low + r * p.step) - 1;
      if(y2 - y1 >= 2)
         y2--;                                       // one empty pixel between the rows
      if(y2 < y1)
         y2 = y1;
      for(int y = MathMax(0, y1); y <= y2 && y < g_h; y++)
         if(all > g_all[y])
           {
            g_all[y] = all;
            g_part[y] = part;
            g_in[y] = (r >= p.val && r <= p.vah ? 1 : 0);
           }
     }
   uint up1 = Argb(InpUp, InpOpacityIn), dn1 = Argb(InpDown, InpOpacityIn);
   uint up0 = Argb(InpUp, InpOpacityOut), dn0 = Argb(InpDown, InpOpacityOut);
   for(int y = 0; y < g_h; y++)
     {
      if(g_all[y] == 0)
         continue;
      uint cu = (g_in[y] == 1 ? up1 : up0), cd = (g_in[y] == 1 ? dn1 : dn0);
      if(dir > 0)
        {
         Fill(y, base, base + g_part[y], cu);
         Fill(y, base + g_part[y], base + g_all[y], cd);
        }
      else
        {
         Fill(y, base - g_part[y], base, cu);
         Fill(y, base - g_all[y], base - g_part[y], cd);
        }
     }
  }

//+------------------------------------------------------------------+
void Paint()
  {
   g_w = (int)ChartGetInteger(0, CHART_WIDTH_IN_PIXELS);
   g_h = (int)ChartGetInteger(0, CHART_HEIGHT_IN_PIXELS);
   g_max = ChartGetDouble(0, CHART_PRICE_MAX);
   g_min = ChartGetDouble(0, CHART_PRICE_MIN);
   g_first = (int)ChartGetInteger(0, CHART_FIRST_VISIBLE_BAR);
   g_width = (int)ChartGetInteger(0, CHART_WIDTH_IN_BARS);
   if(g_w < 50 || g_h < 50 || g_max <= g_min)
      return;
   int right = MathMax(0, g_first - g_width + 1);
   int x1 = 0, x2 = 0, y = 0;
   g_x0 = 0.0;
   g_bw = (double)(1 << (int)ChartGetInteger(0, CHART_SCALE));
   if(ChartTimePriceToXY(0, 0, iTime(_Symbol, g_period, g_first), g_min, x1, y))
     {
      g_x0 = x1;
      if(g_first - right > 5 && ChartTimePriceToXY(0, 0, iTime(_Symbol, g_period, right), g_min, x2, y) && x2 > x1)
         g_bw = double(x2 - x1) / (g_first - right);
     }
   ArrayResize(g_px, g_w * g_h);
   ArrayInitialize(g_px, 0);
   ArrayResize(g_all, g_h);
   ArrayResize(g_part, g_h);
   ArrayResize(g_in, g_h);
   if(g_multi)
      DrawPeriods();
   else
      if(g_n > 0)
         DrawOne(g_vp[0], right);
   if(!ResourceCreate(g_res, g_px, g_w, g_h, 0, 0, g_w, COLOR_FORMAT_ARGB_NORMALIZE))
      return;
   string name = g_id + "_img";
   if(ObjectFind(0, name) < 0)
     {
      ObjectCreate(0, name, OBJ_BITMAP_LABEL, 0, 0, 0);
      ObjectSetInteger(0, name, OBJPROP_CORNER, CORNER_LEFT_UPPER);
      ObjectSetInteger(0, name, OBJPROP_XDISTANCE, 0);
      ObjectSetInteger(0, name, OBJPROP_YDISTANCE, 0);
      ObjectSetInteger(0, name, OBJPROP_BACK, true);
      ObjectSetInteger(0, name, OBJPROP_SELECTABLE, false);
      ObjectSetInteger(0, name, OBJPROP_HIDDEN, true);
     }
   ObjectSetString(0, name, OBJPROP_BMPFILE, 0, g_res);
   Tags();
   Info();
   ChartRedraw(0);
  }

//+------------------------------------------------------------------+
void DrawOne(const VpProfile &p, const int right)
  {
   int xa = X(p.first), xb = X(p.last) + (int)MathRound(g_bw);
   if(p.end == 0 && right == 0)
      xb = g_w;                                      // the last bar is on the screen: use the free space next to it
   if(InpRange == VP_VISIBLE)
     {
      xa = 0;
      xb = g_w;
     }
   if(xb <= 0 || xa >= g_w)
      return;
   int from = MathMax(0, xa), to = MathMin(g_w, xb);
   int len = MathMin(g_w, MathMax(40, (to - from) * InpWidth / 100));
   if(InpSide == VP_RIGHT)
      Rows(p, xb, -1, len);
   else
      Rows(p, from, 1, len);
   if(InpShowVa)
     {
      Line(Vah(p), from, g_w, InpVa, false);
      Line(Val(p), from, g_w, InpVa, false);
     }
   if(InpShowPoc)
      Line(Poc(p), from, g_w, InpPoc, true);
  }

//+------------------------------------------------------------------+
void DrawPeriods()
  {
   for(int k = g_n - 1; k >= 0; k--)
     {
      if(g_vp[k].rows == 0)
         continue;
      int xa = X(g_vp[k].first), xb = X(g_vp[k].last) + (int)MathRound(g_bw), span = xb - xa;
      if(k == 0 && g_n > 1 && g_vp[1].rows > 0)
         span = MathMax(span, X(g_vp[1].last) + (int)MathRound(g_bw) - X(g_vp[1].first));   // as wide as the period before
      if(xa < g_w && xa + span > 0)
         Rows(g_vp[k], xa, 1, MathMax(2, (int)MathRound(span * MathMin(100.0, InpWidth * 2.4) / 100.0)));
     }
   for(int k = g_n - 1; k >= 0; k--)
     {
      if(g_vp[k].rows == 0)
         continue;
      int xa = X(g_vp[k].first), xb = (k == 0 ? g_w : X(g_vp[k].last) + (int)MathRound(g_bw));
      if(InpShowVa)
        {
         int to = (k == 1 && InpCarry ? g_w : xb);
         Line(Vah(g_vp[k]), xa, to, InpVa, false);
         Line(Val(g_vp[k]), xa, to, InpVa, false);
        }
      if(InpShowPoc)
        {
         int to = xb;
         if(k > 0 && InpNaked)
            to = (g_vp[k].touch > 0 ? MathMax(xb, X(g_vp[k].touch) + (int)MathRound(g_bw)) : g_w);
         Line(Poc(g_vp[k]), xa, to, InpPoc, true);
        }
     }
  }

//+------------------------------------------------------------------+
//| Price tags at the right edge                                     |
//+------------------------------------------------------------------+
void Tag(const string tail, const string text, const int y, const int height, const double scale, const color c)
  {
   string name = g_id + tail;
   if(text == "" || y < -height || y > g_h)
     {
      ObjectDelete(0, name);
      return;
     }
   if(ObjectFind(0, name) < 0)
     {
      ObjectCreate(0, name, OBJ_EDIT, 0, 0, 0);
      ObjectSetInteger(0, name, OBJPROP_CORNER, CORNER_LEFT_UPPER);
      ObjectSetInteger(0, name, OBJPROP_READONLY, true);
      ObjectSetInteger(0, name, OBJPROP_ALIGN, ALIGN_CENTER);
      ObjectSetInteger(0, name, OBJPROP_SELECTABLE, false);
      ObjectSetInteger(0, name, OBJPROP_HIDDEN, true);
      ObjectSetString(0, name, OBJPROP_FONT, "Arial");
      ObjectSetInteger(0, name, OBJPROP_FONTSIZE, 8);
      ObjectSetInteger(0, name, OBJPROP_COLOR, clrWhite);
      ObjectSetInteger(0, name, OBJPROP_BGCOLOR, c);
      ObjectSetInteger(0, name, OBJPROP_BORDER_COLOR, c);
     }
   int width = (int)MathRound((StringLen(text) * 6.3 + 10.0) * scale);
   ObjectSetInteger(0, name, OBJPROP_XSIZE, width);
   ObjectSetInteger(0, name, OBJPROP_YSIZE, height);
   ObjectSetInteger(0, name, OBJPROP_XDISTANCE, g_w - width - 1);
   ObjectSetInteger(0, name, OBJPROP_YDISTANCE, y - height / 2);
   ObjectSetString(0, name, OBJPROP_TEXT, text);
  }

void Tags()
  {
   double scale = MathMax(1.0, TerminalInfoInteger(TERMINAL_SCREEN_DPI) / 96.0);
   int height = (int)MathRound(17 * scale);
   bool ok = (InpTags && g_n > 0 && g_vp[0].rows > 0);
   int yp = 0, yh = 0, yl = 0;
   if(ok)
     {
      yp = Y(Poc(g_vp[0]));
      yh = Y(Vah(g_vp[0]));
      yl = Y(Val(g_vp[0]));
      if(InpShowPoc)                                 // keep the three tags apart
        {
         yh = MathMin(yh, yp - height);
         yl = MathMax(yl, yp + height);
        }
     }
   Tag("_poc", (ok && InpShowPoc ? "POC " + DoubleToString(Poc(g_vp[0]), _Digits) : ""), yp, height, scale, InpPoc);
   Tag("_vah", (ok && InpShowVa ? "VAH " + DoubleToString(Vah(g_vp[0]), _Digits) : ""), yh, height, scale, InpVa);
   Tag("_val", (ok && InpShowVa ? "VAL " + DoubleToString(Val(g_vp[0]), _Digits) : ""), yl, height, scale, InpVa);
  }

//+------------------------------------------------------------------+
//| Info lines, bottom left                                          |
//+------------------------------------------------------------------+
void Note(const string tail, const string text, const int y)
  {
   string name = g_id + tail;
   if(text == "")
     {
      ObjectDelete(0, name);
      return;
     }
   if(ObjectFind(0, name) < 0)
     {
      ObjectCreate(0, name, OBJ_LABEL, 0, 0, 0);
      ObjectSetInteger(0, name, OBJPROP_CORNER, CORNER_LEFT_LOWER);
      ObjectSetInteger(0, name, OBJPROP_ANCHOR, ANCHOR_LEFT_LOWER);
      ObjectSetInteger(0, name, OBJPROP_XDISTANCE, 8);
      ObjectSetInteger(0, name, OBJPROP_SELECTABLE, false);
      ObjectSetInteger(0, name, OBJPROP_HIDDEN, true);
      ObjectSetString(0, name, OBJPROP_FONT, "Arial");
      ObjectSetInteger(0, name, OBJPROP_FONTSIZE, 9);
      ObjectSetInteger(0, name, OBJPROP_COLOR, InpVa);
     }
   ObjectSetInteger(0, name, OBJPROP_YDISTANCE, y);
   ObjectSetString(0, name, OBJPROP_TEXT, text);
  }

void Info()
  {
   string a = "", b = "", c = "";
   if(g_n > 0 && g_vp[0].rows > 0)
     {
      double price = SymbolInfoDouble(_Symbol, SYMBOL_BID);
      double vah = Vah(g_vp[0]), val = Val(g_vp[0]);
      if(InpInfo)
        {
         a = "POC " + DoubleToString(Poc(g_vp[0]), _Digits) + "   VA " + DoubleToString(val, _Digits) + " to " + DoubleToString(vah, _Digits) +
             (price > vah ? "   price above" : price < val ? "   price below" : "   price inside");
         b = (g_vp[0].real ? "Real volume, " : "Tick volume, ");
         if(g_vp[0].tf == 0 || g_vp[0].whole == g_vp[0].bars)
            b += "from the chart bars";
         else
           {
            b += "from " + (g_vp[0].tf < 60 ? "M" + IntegerToString(g_vp[0].tf) : g_vp[0].tf < 1440 ? "H" + IntegerToString(g_vp[0].tf / 60) : "D1") + " bars";
            if(g_vp[0].whole > 0)
               b += ", " + IntegerToString(g_vp[0].whole) + " of " + IntegerToString(g_vp[0].bars) + " bars as one piece";
           }
         if(g_multi && g_n > 1 && g_vp[1].rows > 0)
            c = "Last finished: POC " + DoubleToString(Poc(g_vp[1]), _Digits) + "   VA " + DoubleToString(Val(g_vp[1]), _Digits) + " to " + DoubleToString(Vah(g_vp[1]), _Digits);
        }
     }
   else
      a = g_note;
   double scale = MathMax(1.0, TerminalInfoInteger(TERMINAL_SCREEN_DPI) / 96.0);
   Note("_i1", a, (int)MathRound(((b == "" ? 0 : 16) + (c == "" ? 0 : 16) + 6) * scale));
   Note("_i2", b, (int)MathRound(((c == "" ? 0 : 16) + 6) * scale));
   Note("_i3", c, (int)MathRound(6 * scale));
  }
//+------------------------------------------------------------------+
