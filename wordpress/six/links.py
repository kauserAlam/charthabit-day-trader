# -*- coding: utf-8 -*-
from edits import a
L={
'1003557':[
('The stop for everything moves up each time.</li>',
 'The stop for everything moves up each time.</li>\n<li><strong>Limits:</strong> at most 4 units in one market, 6 in closely related ones such as gold and silver, 10 in loosely related ones, and 12 in one direction over everything. A script on one chart can only use the first of these. On the page of our '+a('/turtle-trading-ea-mt5/','Turtle EA for MT5')+' you can see what the limits of 6 and 12 change across nine markets.</li>'),
],
'1003559':[
("The close of a Heikin Ashi candle isn't where the market closed, and gaps vanish from view. Which brings us to the trap.",
 "The close of a Heikin Ashi candle isn't where the market closed, gaps vanish from view, and "+a('/candlestick-patterns-the-ones-that-matter-and-how-to-trade-them/','candlestick patterns')+" such as the hammer don't mean the same thing on averaged prices. The difference between the two prices is also what causes the backtest trap in the next section."),
("we can't tell you it works. Costs hurt more",
 "we can't tell you it works. On gold we did run H1 and H4 candles, with a robot and other exits, and those results are on the page of our "+a('/heikin-ashi-ea-mt5/','Heikin Ashi EA for MT5')+". Costs hurt more"),
],
'1003575':[
('as a cash CFD.','as a cash '+a('/cfd-trading/','CFD')+'.'),
('you pay swap every night,','you pay '+a('/swap-rollover-forex/','swap')+' every night,'),
('on three US indices from','on three '+a('/how-stock-indices-work-sp500-nasdaq-dow/','US indices')+' from'),
('Open the Strategy Tester (Ctrl+R), choose','Open the '+a('/mt5-strategy-tester-guide-how-backtesting-works/','Strategy Tester')+' (Ctrl+R), choose'),
('is a netting account, since','is a '+a('/mt5-hedging-vs-netting/','netting account')+', since'),
('The robot writes the exact amount there.','The robot writes the exact amount there. For the rest of the checks, see how to '+a('/how-to-evaluate-a-forex-expert-advisor-before-live/','evaluate an Expert Advisor before running it live')+'.'),
],
'1003577':[
('so put markets together that tend to move together.','so put markets together that '+a('/currency-correlation-in-forex-how-to-read-and-use-it/','tend to move together')+". The Turtles' limit of 10 units for loosely related markets is not in the robot, and our tests ran without it."),
("MT5's own ATR indicator","MT5's own "+a('/atr-indicator-explained/','ATR indicator')),
('and so is overnight swap:','and so is '+a('/swap-rollover-forex/','overnight swap')+':'),
('in the Strategy Tester, and use a deposit','in the '+a('/mt5-strategy-tester-guide-how-backtesting-works/','Strategy Tester')+', and use a deposit'),
('We also ran it on a hedging account, where every unit is a separate position, and on a netting account,','We also ran it on a hedging account, where every unit is a separate position, and on a '+a('/mt5-hedging-vs-netting/','netting account')+','),
('Each unit risks 0.5% of the account.','Each unit '+a('/position-sizing-by-volatility-atr/','risks 0.5% of the account')+'.'),
],
'1003583':[
('Add a normal spread and swap','Add a normal '+a('/forex-spread-explained/','spread')+' and swap'),
('ATR is the average range of recent candles.',a('/atr-indicator-explained/','ATR')+' is the average range of recent candles.'),
('The smallest trade, 0.01 lot, is one ounce,','The smallest trade, 0.01 lot, is '+a('/xauusd-pip-value-lot-size/','one ounce of gold')+','),
('a cent account or a broker','a '+a('/metatrader-account-types-standard-ecn-cent-swap-free/','cent account')+' or a broker'),
('in the Strategy Tester (Ctrl+R), one at a time,','in the '+a('/mt5-strategy-tester-guide-how-backtesting-works/','Strategy Tester')+' (Ctrl+R), one at a time,'),
],
'1003555':[]}
RISK={
'1003555':'Trading can lose you money, and past results say nothing certain about the next trade. This page is for learning.',
'1003557':'Breakout trading loses more often than it wins, and you can lose money with it. Nothing here is a recommendation to buy or sell.',
'1003559':'All of these tests look back. The next trade can lose money, so try the script on paper first. This is no investment advice.',
'1003575':'CFDs on margin carry a high risk of loss. The results come from a simulator and are no promise for your account.',
'1003577':'Trading with leverage can cost you your whole deposit. Run the robot on a demo account first.',
'1003583':'Gold on margin can move against you faster than a stop can fill. Run the robot on a demo account before you risk money.'}
