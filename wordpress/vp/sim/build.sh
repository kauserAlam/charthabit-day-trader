#!/bin/bash
# master source -> .mq5/.mq4 -> C++ -> test programs
set -e
cd /home/claude/vp/mql && python3 gen.py >/dev/null
cd /home/claude/vp/sim
for v in 5 4; do python3 mq2cpp.py ../mql/ChartHabit_Volume_Profile.mq$v vp$v.inc.cpp; g++ -std=c++17 -O1 -g -Wall -Wextra -Wno-unused-parameter -Wno-unused-variable -fsanitize=address,undefined -DINC="\"vp$v.inc.cpp\"" main.cpp -o vp$v 2>&1 | grep -E "error|vp$v.inc.cpp.*warning" | head -20 & done; wait
