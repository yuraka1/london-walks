google-chrome --version; mkdir -p out
one(){ for r in 1 2 3 4; do node t15.js $PAGE > out/m_$1_$r.txt 2>&1; echo "RUN $1.$r exit $? pass $(grep -c ^PASS out/m_$1_$r.txt)"; grep -E "HANG|^FAIL|Error" out/m_$1_$r.txt | cut -c1-1500; done; }
one a & one b & one c & wait
