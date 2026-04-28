/* 1. 시장 기본 설정 */
const market = { a: 100, b: 1, c: 10, d: 1 };
let demandData = [];
let supplyData = [];

// ★ 모든 잉여와 손실 면적(다각형)의 좌표를 저장할 전역 변수
window.surplusPolygons = { 
    cs: null, ps: null,       // 소비자 잉여, 생산자 잉여
    gov: null,                // 정부 조세 수입
    dwl: null,                // 총 자중손실 (폐쇄경제)
    csDwl: null, psDwl: null  // 소비자측 DWL, 생산자측 DWL (개방경제)
};

/* 2. 커스텀 차트 플러그인 (면적 색칠 & 드래그 점선 그리기) */
const surplusFillPlugin = {
    id: 'surplusFill',
    beforeDatasetsDraw: (chart) => {
        if (!window.surplusPolygons) return;
        const ctx = chart.ctx;
        const xAxis = chart.scales.x;
        const yAxis = chart.scales.y;

        function drawPolygon(points, color) {
            if (!points || points.length < 3) return;
            ctx.beginPath();
            ctx.fillStyle = color;
            ctx.moveTo(xAxis.getPixelForValue(points[0].x), yAxis.getPixelForValue(points[0].y));
            for (let i = 1; i < points.length; i++) {
                ctx.lineTo(xAxis.getPixelForValue(points[i].x), yAxis.getPixelForValue(points[i].y));
            }
            ctx.closePath();
            ctx.fill();
        }

        // 영역별로 고유한 색상(투명도 포함)을 입혀서 렌더링합니다.
        drawPolygon(window.surplusPolygons.cs, 'rgba(37, 99, 235, 0.2)');    // 파란색 (CS)
        drawPolygon(window.surplusPolygons.ps, 'rgba(16, 185, 129, 0.2)');    // 초록색 (PS)
        drawPolygon(window.surplusPolygons.gov, 'rgba(139, 92, 246, 0.35)');  // 보라색 (정부 수입)
        drawPolygon(window.surplusPolygons.dwl, 'rgba(239, 68, 68, 0.3)');    // 빨간색 (폐쇄경제 DWL)
        drawPolygon(window.surplusPolygons.csDwl, 'rgba(239, 68, 68, 0.3)');  // 빨간색 (소비자 DWL)
        drawPolygon(window.surplusPolygons.psDwl, 'rgba(245, 158, 11, 0.3)'); // 오렌지색 (생산자 DWL)
    }
};

const draggableLinesPlugin = {
    id: 'draggableLines',
    afterDatasetsDraw: (chart) => {
        const ctx = chart.ctx;
        const xAxis = chart.scales.x;
        const yAxis = chart.scales.y;
        
        const isPriceActive = document.getElementById('priceToggle').checked;
        const isQtyActive = document.getElementById('quantityToggle').checked;
        const priceVal = Number(document.getElementById('priceInput').value);
        const qtyVal = Number(document.getElementById('quantityInput').value);

        ctx.save();
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);

        if (isPriceActive) {
            const yPixel = yAxis.getPixelForValue(priceVal);
            ctx.beginPath(); ctx.strokeStyle = '#ef4444';
            ctx.moveTo(xAxis.left, yPixel); ctx.lineTo(xAxis.right, yPixel); ctx.stroke();
            ctx.fillStyle = '#ef4444'; ctx.fillRect(xAxis.left - 10, yPixel - 10, 20, 20);
            ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Inter';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('P', xAxis.left, yPixel);
        }

        if (isQtyActive) {
            const xPixel = xAxis.getPixelForValue(qtyVal);
            ctx.beginPath(); ctx.strokeStyle = '#2563eb';
            ctx.moveTo(xPixel, yAxis.top); ctx.lineTo(xPixel, yAxis.bottom); ctx.stroke();
            ctx.fillStyle = '#2563eb'; ctx.fillRect(xPixel - 10, yAxis.bottom - 10, 20, 20);
            ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Inter';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Q', xPixel, yAxis.bottom);
        }

        const isWpVis = document.getElementById('wpVisToggle').checked;
        const isWpApp = document.getElementById('wpAppToggle').checked;
        const wpVal = Number(document.getElementById('wpInput').value);
        const tariffVal = Number(document.getElementById('tariffInput').value);

        if (isWpVis || isWpApp) {
            const yPixel = yAxis.getPixelForValue(wpVal);
            ctx.beginPath(); ctx.strokeStyle = '#f59e0b';
            ctx.moveTo(xAxis.left, yPixel); ctx.lineTo(xAxis.right, yPixel); ctx.stroke();
            ctx.fillStyle = '#f59e0b'; ctx.fillRect(xAxis.right - 30, yPixel - 10, 30, 20);
            ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Inter';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Pw', xAxis.right - 15, yPixel);
        }

        if (isWpApp && tariffVal > 0) {
            const tariffPrice = wpVal + tariffVal;
            const yPixel = yAxis.getPixelForValue(tariffPrice);
            ctx.beginPath(); ctx.strokeStyle = '#8b5cf6';
            ctx.moveTo(xAxis.left, yPixel); ctx.lineTo(xAxis.right, yPixel); ctx.stroke();
            ctx.fillStyle = '#8b5cf6'; ctx.fillText('Pw + t', xAxis.right - 20, yPixel - 10);
        }

        ctx.restore();
    }
};

/* 3. Chart.js 차트 초기 세팅 */
const ctx = document.getElementById('econChart').getContext('2d');
const econChart = new Chart(ctx, {
    type: 'scatter',
    data: {
        datasets: [
            { label: '수요 곡선', data: demandData, borderColor: '#2563eb', borderWidth: 2, pointRadius: 0, pointHoverRadius: 0, showLine: true, fill: false, tension: 0 },
            { label: '공급 곡선', data: supplyData, borderColor: '#10b981', borderWidth: 2, pointRadius: 0, pointHoverRadius: 0, showLine: true, fill: false, tension: 0 }
        ]
    },
    options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        scales: {
            x: { type: 'linear', position: 'bottom', title: { display: true, text: '수량 (Q)', font: { weight: 'bold' } }, min: 0, max: 100 },
            y: { title: { display: true, text: '가격 (P)', font: { weight: 'bold' } }, min: 0, max: 100 }
        },
        plugins: { tooltip: { enabled: false } }
    },
    plugins: [surplusFillPlugin, draggableLinesPlugin]
});

/* 4. HTML 요소 연결 (DOM 조작) */
const priceSlider = document.getElementById('priceSlider'); const priceInput = document.getElementById('priceInput'); const priceToggle = document.getElementById('priceToggle');
const quantitySlider = document.getElementById('quantitySlider'); const quantityInput = document.getElementById('quantityInput'); const quantityToggle = document.getElementById('quantityToggle');
const wpVisToggle = document.getElementById('wpVisToggle'); const wpAppToggle = document.getElementById('wpAppToggle'); const wpSlider = document.getElementById('wpSlider'); const wpInput = document.getElementById('wpInput');
const tariffSlider = document.getElementById('tariffSlider'); const tariffInput = document.getElementById('tariffInput');
const slopeDSlider = document.getElementById('slopeDSlider'); const slopeDInput = document.getElementById('slopeDInput');
const slopeSSlider = document.getElementById('slopeSSlider'); const slopeSInput = document.getElementById('slopeSInput');
const vDemandToggle = document.getElementById('vDemandToggle'); const vDemandSlider = document.getElementById('vDemandSlider'); const vDemandInput = document.getElementById('vDemandInput');
const vSupplyToggle = document.getElementById('vSupplyToggle'); const vSupplySlider = document.getElementById('vSupplySlider'); const vSupplyInput = document.getElementById('vSupplyInput');
const hDemandToggle = document.getElementById('hDemandToggle'); const hDemandSlider = document.getElementById('hDemandSlider'); const hDemandInput = document.getElementById('hDemandInput');
const hSupplyToggle = document.getElementById('hSupplyToggle'); const hSupplySlider = document.getElementById('hSupplySlider'); const hSupplyInput = document.getElementById('hSupplyInput');

/* 5. 경제학 계산 및 차트 갱신 로직 (적분 및 면적 좌표 생성 포함) */
function calculateSurplus() {
    const fixedP = Number(priceInput.value); const fixedQ = Number(quantityInput.value);
    const isPActive = priceToggle.checked; const isQActive = quantityToggle.checked;
    const isWpApp = document.getElementById('wpAppToggle').checked; 
    const wpVal = Number(document.getElementById('wpInput').value);
    
    const isVD = vDemandToggle.checked, vDQ = Number(vDemandInput.value);
    const isHD = hDemandToggle.checked, hDP = Number(hDemandInput.value);
    const isVS = vSupplyToggle.checked, vSQ = Number(vSupplyInput.value);
    const isHS = hSupplyToggle.checked, hSP = Number(hSupplyInput.value);

    // ★ 렌더링 전 모든 면적 좌표 초기화
    window.surplusPolygons = { cs: null, ps: null, gov: null, dwl: null, csDwl: null, psDwl: null };

    function areaUnderDemand(q) {
        if (q <= 0) return 0;
        if (isVD) return 100 * q; 
        if (isHD) return hDP * q; 
        return market.a * q - 0.5 * market.b * q * q; 
    }
    function areaUnderSupply(q) {
        if (q <= 0) return 0;
        if (isVS) return 0; 
        if (isHS) return hSP * q; 
        return market.c * q + 0.5 * market.d * q * q;
    }
    function getDemandP(q) { return isVD ? 100 : (isHD ? hDP : market.a - market.b * q); }
    function getSupplyP(q) { return isVS ? 0 : (isHS ? hSP : market.c + market.d * q); }
    function getDemandQ(p) { return isVD ? vDQ : (isHD ? (p <= hDP ? 100 : 0) : (market.a - p) / market.b); }
    function getSupplyQ(p) { return isVS ? vSQ : (isHS ? (p >= hSP ? 100 : 0) : (p - market.c) / market.d); }

    function getDemandTopEdge(q) {
        if (isVD) return [ {x: 0, y: 100}, {x: q, y: 100} ];
        if (isHD) return [ {x: 0, y: hDP}, {x: q, y: hDP} ];
        return [ {x: 0, y: market.a}, {x: q, y: market.a - market.b * q} ];
    }
    function getSupplyBottomEdge(q) {
        if (isVS) return [ {x: 0, y: 0}, {x: q, y: 0} ];
        if (isHS) return [ {x: 0, y: hSP}, {x: q, y: hSP} ];
        return [ {x: 0, y: market.c}, {x: q, y: market.c + market.d * q} ];
    }

    let eqQ = 0, eqP = 0;
    if (isVD && isVS) { eqQ = Math.min(vDQ, vSQ); eqP = (vDQ >= vSQ) ? 100 : 0; } 
    else if (isHD && isHS) { eqP = hDP; eqQ = (hDP >= hSP) ? 100 : 0; } 
    else if (isVD && isHS) { eqQ = vDQ; eqP = hSP; } 
    else if (isHD && isVS) { eqQ = vSQ; eqP = hDP; } 
    else if (isVD) { eqQ = vDQ; eqP = market.c + market.d * eqQ; } 
    else if (isVS) { eqQ = vSQ; eqP = market.a - market.b * eqQ; } 
    else if (isHD) { eqP = hDP; eqQ = (eqP - market.c) / market.d; } 
    else if (isHS) { eqP = hSP; eqQ = (market.a - eqP) / market.b; } 
    else { eqQ = (market.a - market.c) / (market.b + market.d); eqP = market.a - market.b * eqQ; }
    eqQ = Math.max(0, Math.min(100, eqQ));

    let cs = 0, ps = 0, total = 0, dwl = 0;


    // 개방경제 (무역 및 관세) 계산 및 색칠
    if (isWpApp) {
        const t = Number(document.getElementById('tariffInput').value); 
        
        // ★ [핵심 수정] 유효 국내 가격(effectivePw) 산출 로직
        let effectivePw = wpVal; 
        if (wpVal < eqP) {
            // 수입국일 경우에만 관세가 가격을 올림. 단, 폐쇄경제 균형(eqP)을 초과할 수 없음 (금지적 관세)
            effectivePw = Math.min(eqP, wpVal + t); 
        }
        
        let qD_free = Math.max(0, Math.min(100, getDemandQ(wpVal)));
        let qS_free = Math.max(0, Math.min(100, getSupplyQ(wpVal)));
        
        // 가격은 effectivePw를 따름
        let qD_tariff = Math.max(0, Math.min(100, getDemandQ(effectivePw)));
        let qS_tariff = Math.max(0, Math.min(100, getSupplyQ(effectivePw)));

        cs = areaUnderDemand(qD_tariff) - (effectivePw * qD_tariff);
        ps = (effectivePw * qS_tariff) - areaUnderSupply(qS_tariff);
        cs = Math.max(0, cs); ps = Math.max(0, ps);
        
        const imports = Math.max(0, qD_tariff - qS_tariff);
        
        // 실제로 시장에 영향을 미친 유효 관세액 산출
        const appliedTariff = effectivePw - wpVal; 
        const govRev = appliedTariff * imports; 
        
        const psDwl = 0.5 * appliedTariff * Math.max(0, qS_tariff - qS_free);
        const csDwl = 0.5 * appliedTariff * Math.max(0, qD_free - qD_tariff);
        dwl = psDwl + csDwl; total = cs + ps + govRev;

        // [색칠] CS, PS 영역
        if (cs > 0 && qD_tariff > 0) {
            let pts = getDemandTopEdge(qD_tariff);
            pts.push({x: qD_tariff, y: effectivePw}, {x: 0, y: effectivePw});
            window.surplusPolygons.cs = pts;
        }
        if (ps > 0 && qS_tariff > 0) {
            let pts = [ {x: 0, y: effectivePw}, {x: qS_tariff, y: effectivePw} ];
            let bPts = getSupplyBottomEdge(qS_tariff);
            pts.push(bPts[1], bPts[0]);
            window.surplusPolygons.ps = pts;
        }

        // [색칠] 정부 조세 수입 (보라색 사각형)
        if (govRev > 0 && qD_tariff > qS_tariff) {
            window.surplusPolygons.gov = [
                {x: qS_tariff, y: wpVal}, {x: qD_tariff, y: wpVal}, 
                {x: qD_tariff, y: effectivePw}, {x: qS_tariff, y: effectivePw}
            ];
        }

        // [색칠] 생산자측 DWL (오렌지색 삼각형)
        if (psDwl > 0 && qS_tariff > qS_free) {
            window.surplusPolygons.psDwl = [
                {x: qS_free, y: wpVal}, {x: qS_tariff, y: effectivePw}, {x: qS_tariff, y: wpVal}
            ];
        }

        // [색칠] 소비자측 DWL (빨간색 삼각형)
        if (csDwl > 0 && qD_free > qD_tariff) {
            window.surplusPolygons.csDwl = [
                {x: qD_tariff, y: effectivePw}, {x: qD_free, y: wpVal}, {x: qD_tariff, y: wpVal}
            ];
        }

        document.getElementById('govVal').innerText = govRev.toFixed(1);
        document.getElementById('csDwlVal').innerText = csDwl.toFixed(1);
        document.getElementById('psDwlVal').innerText = psDwl.toFixed(1);

    } else {

    // 폐쇄경제 계산 및 색칠
        document.getElementById('govVal').innerText = "0.0";
        document.getElementById('csDwlVal').innerText = "0.0";
        document.getElementById('psDwlVal').innerText = "0.0";

        let maxTotal = areaUnderDemand(eqQ) - areaUnderSupply(eqQ);
        let actualQ = eqQ;
        if (isQActive) actualQ = Math.min(actualQ, fixedQ);
        if (isPActive) {
            let qD = isVD ? vDQ : (isHD ? (fixedP <= hDP ? 100 : 0) : (market.a - fixedP) / market.b);
            let qS = isVS ? vSQ : (isHS ? (fixedP >= hSP ? 100 : 0) : (fixedP - market.c) / market.d);
            if (fixedP < eqP) actualQ = Math.min(actualQ, qS); 
            else if (fixedP > eqP) actualQ = Math.min(actualQ, qD);
        }
        actualQ = Math.max(0, Math.min(100, actualQ));

        if (actualQ > 0) {
            let curP_D = getDemandP(actualQ); let curP_S = getSupplyP(actualQ);
            let basePrice_C = isPActive ? fixedP : curP_D; let basePrice_P = isPActive ? fixedP : curP_S;
            if (!isPActive && actualQ === eqQ) { basePrice_C = eqP; basePrice_P = eqP; }

            cs = areaUnderDemand(actualQ) - (basePrice_C * actualQ);
            ps = (basePrice_P * actualQ) - areaUnderSupply(actualQ);

            // [색칠] CS, PS 영역
            if (cs > 0) {
                let pts = getDemandTopEdge(actualQ);
                pts.push({x: actualQ, y: basePrice_C}, {x: 0, y: basePrice_C});
                window.surplusPolygons.cs = pts;
            }
            if (ps > 0) {
                let pts = [ {x: 0, y: basePrice_P}, {x: actualQ, y: basePrice_P} ];
                let bPts = getSupplyBottomEdge(actualQ);
                pts.push(bPts[1], bPts[0]);
                window.surplusPolygons.ps = pts;
            }
        }
        
        cs = Math.max(0, cs); ps = Math.max(0, ps);
        total = cs + ps; dwl = Math.max(0, maxTotal - total);

        // [색칠] 일반 가격/수량 통제 시 발생하는 자중손실(DWL) 영역 (빨간색)
        if (dwl > 0 && actualQ < eqQ) {
            window.surplusPolygons.dwl = [
                {x: actualQ, y: getDemandP(actualQ)}, 
                {x: eqQ, y: getDemandP(eqQ)}, 
                {x: eqQ, y: getSupplyP(eqQ)}, 
                {x: actualQ, y: getSupplyP(actualQ)}
            ];
        }
    }

    document.getElementById('csVal').innerText = cs.toFixed(1);
    document.getElementById('psVal').innerText = ps.toFixed(1);
    document.getElementById('totalVal').innerText = total.toFixed(1);
    document.getElementById('dwlVal').innerText = dwl.toFixed(1);
}

function updateGraphAndData() {
    demandData = []; supplyData = [];
    market.b = Number(slopeDInput.value); market.d = Number(slopeSInput.value);
    
    const isVD = vDemandToggle.checked, vDQ = Number(vDemandInput.value);
    const isHD = hDemandToggle.checked, hDP = Number(hDemandInput.value);
    const isVS = vSupplyToggle.checked, vSQ = Number(vSupplyInput.value);
    const isHS = hSupplyToggle.checked, hSP = Number(hSupplyInput.value);

    if (isVD) { demandData.push({ x: vDQ, y: 100 }, { x: vDQ, y: 0 }); slopeDSlider.disabled = true; slopeDInput.disabled = true; } 
    else if (isHD) { demandData.push({ x: 0, y: hDP }, { x: 100, y: hDP }); slopeDSlider.disabled = true; slopeDInput.disabled = true; } 
    else { for (let q = 0; q <= 100; q += 5) { let pD = market.a - market.b * q; if (pD >= 0 && pD <= 100) demandData.push({ x: q, y: pD }); } slopeDSlider.disabled = false; slopeDInput.disabled = false; }

    if (isVS) { supplyData.push({ x: vSQ, y: 100 }, { x: vSQ, y: 0 }); slopeSSlider.disabled = true; slopeSInput.disabled = true; } 
    else if (isHS) { supplyData.push({ x: 0, y: hSP }, { x: 100, y: hSP }); slopeSSlider.disabled = true; slopeSInput.disabled = true; } 
    else { for (let q = 0; q <= 100; q += 5) { let pS = market.c + market.d * q; if (pS >= 0 && pS <= 100) supplyData.push({ x: q, y: pS }); } slopeSSlider.disabled = false; slopeSInput.disabled = false; }

    econChart.data.datasets[0].data = demandData; econChart.data.datasets[1].data = supplyData;
    calculateSurplus(); econChart.update(); 
}

/* 6. 이벤트 리스너 연결 */
function syncInputsAndCalculate(source, target) { target.value = source.value; updateGraphAndData(); }
function handleToggle(toggle, slider, input) { const active = toggle.checked; slider.disabled = !active; input.disabled = !active; updateGraphAndData(); }

priceSlider.addEventListener('input', () => syncInputsAndCalculate(priceSlider, priceInput)); priceInput.addEventListener('input', () => syncInputsAndCalculate(priceInput, priceSlider));
quantitySlider.addEventListener('input', () => syncInputsAndCalculate(quantitySlider, quantityInput)); quantityInput.addEventListener('input', () => syncInputsAndCalculate(quantityInput, quantitySlider));
priceToggle.addEventListener('change', () => handleToggle(priceToggle, priceSlider, priceInput));
quantityToggle.addEventListener('change', () => handleToggle(quantityToggle, quantitySlider, quantityInput));

function handleWpToggle() { const isActive = wpVisToggle.checked || wpAppToggle.checked; wpSlider.disabled = !isActive; wpInput.disabled = !isActive; updateGraphAndData(); }
wpVisToggle.addEventListener('change', handleWpToggle); wpAppToggle.addEventListener('change', handleWpToggle);
wpSlider.addEventListener('input', () => syncInputsAndCalculate(wpSlider, wpInput)); wpInput.addEventListener('input', () => syncInputsAndCalculate(wpInput, wpSlider));
tariffSlider.addEventListener('input', () => syncInputsAndCalculate(tariffSlider, tariffInput)); tariffInput.addEventListener('input', () => syncInputsAndCalculate(tariffInput, tariffSlider));

slopeDSlider.addEventListener('input', () => syncInputsAndCalculate(slopeDSlider, slopeDInput)); slopeDInput.addEventListener('input', () => syncInputsAndCalculate(slopeDInput, slopeDSlider));
slopeSSlider.addEventListener('input', () => syncInputsAndCalculate(slopeSSlider, slopeSInput)); slopeSInput.addEventListener('input', () => syncInputsAndCalculate(slopeSInput, slopeSSlider));

function handleCurveToggle(type) {
    if (type === 'vD' && vDemandToggle.checked) { hDemandToggle.checked = false; handleToggle(hDemandToggle, hDemandSlider, hDemandInput); }
    if (type === 'hD' && hDemandToggle.checked) { vDemandToggle.checked = false; handleToggle(vDemandToggle, vDemandSlider, vDemandInput); }
    if (type === 'vS' && vSupplyToggle.checked) { hSupplyToggle.checked = false; handleToggle(hSupplyToggle, hSupplySlider, hSupplyInput); }
    if (type === 'hS' && hSupplyToggle.checked) { vSupplyToggle.checked = false; handleToggle(vSupplyToggle, vSupplySlider, vSupplyInput); }
}

vDemandToggle.addEventListener('change', () => { handleCurveToggle('vD'); handleToggle(vDemandToggle, vDemandSlider, vDemandInput); });
hDemandToggle.addEventListener('change', () => { handleCurveToggle('hD'); handleToggle(hDemandToggle, hDemandSlider, hDemandInput); });
vSupplyToggle.addEventListener('change', () => { handleCurveToggle('vS'); handleToggle(vSupplyToggle, vSupplySlider, vSupplyInput); });
hSupplyToggle.addEventListener('change', () => { handleCurveToggle('hS'); handleToggle(hSupplyToggle, hSupplySlider, hSupplyInput); });

vDemandSlider.addEventListener('input', () => syncInputsAndCalculate(vDemandSlider, vDemandInput)); vDemandInput.addEventListener('input', () => syncInputsAndCalculate(vDemandInput, vDemandSlider));
vSupplySlider.addEventListener('input', () => syncInputsAndCalculate(vSupplySlider, vSupplyInput)); vSupplyInput.addEventListener('input', () => syncInputsAndCalculate(vSupplyInput, vSupplySlider));
hDemandSlider.addEventListener('input', () => syncInputsAndCalculate(hDemandSlider, hDemandInput)); hDemandInput.addEventListener('input', () => syncInputsAndCalculate(hDemandInput, hDemandSlider));
hSupplySlider.addEventListener('input', () => syncInputsAndCalculate(hSupplySlider, hSupplyInput)); hSupplyInput.addEventListener('input', () => syncInputsAndCalculate(hSupplyInput, hSupplySlider));

/* 7. 모드 전환 로직 */
const modeToggleBtn = document.getElementById('modeToggleBtn');
let isAdvancedMode = false;
modeToggleBtn.addEventListener('click', () => {
    isAdvancedMode = !isAdvancedMode;
    if (isAdvancedMode) {
        document.body.classList.add('advanced-mode'); modeToggleBtn.classList.add('advanced-active'); modeToggleBtn.innerText = '일반 모드로 돌아가기';
    } else {
        document.body.classList.remove('advanced-mode'); modeToggleBtn.classList.remove('advanced-active'); modeToggleBtn.innerText = '고급 모드로 전환';
        slopeDSlider.value = 1; slopeDInput.value = 1; slopeSSlider.value = 1; slopeSInput.value = 1; updateGraphAndData();
    }
});

/* 8. 마우스 드래그 로직 */
const canvas = document.getElementById('econChart'); let draggingElement = null;

canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect(); const x = e.clientX - rect.left; const y = e.clientY - rect.top;
    const xAxis = econChart.scales.x; const yAxis = econChart.scales.y;
    
    if (priceToggle.checked && Math.abs(y - yAxis.getPixelForValue(Number(priceInput.value))) < 15) { draggingElement = 'price'; return; }
    if (quantityToggle.checked && Math.abs(x - xAxis.getPixelForValue(Number(quantityInput.value))) < 15) { draggingElement = 'quantity'; return; }
    if ((wpVisToggle.checked || wpAppToggle.checked) && Math.abs(y - yAxis.getPixelForValue(Number(wpInput.value))) < 15) { draggingElement = 'wp'; return; }
});

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect(); const x = e.clientX - rect.left; const y = e.clientY - rect.top;
    const xAxis = econChart.scales.x; const yAxis = econChart.scales.y;

    if (!draggingElement) {
        if (priceToggle.checked && Math.abs(y - yAxis.getPixelForValue(Number(priceInput.value))) < 10) { canvas.style.cursor = 'ns-resize'; } 
        else if (quantityToggle.checked && Math.abs(x - xAxis.getPixelForValue(Number(quantityInput.value))) < 10) { canvas.style.cursor = 'ew-resize'; } 
        else if ((wpVisToggle.checked || wpAppToggle.checked) && Math.abs(y - yAxis.getPixelForValue(Number(wpInput.value))) < 10) { canvas.style.cursor = 'ns-resize'; } 
        else { canvas.style.cursor = 'default'; }
        return;
    }

    if (draggingElement === 'price') { let newVal = Math.max(0, Math.min(100, yAxis.getValueForPixel(y))); priceInput.value = newVal.toFixed(0); priceSlider.value = newVal.toFixed(0); } 
    else if (draggingElement === 'quantity') { let newVal = Math.max(0, Math.min(100, xAxis.getValueForPixel(x))); quantityInput.value = newVal.toFixed(0); quantitySlider.value = newVal.toFixed(0); } 
    else if (draggingElement === 'wp') { let newVal = Math.max(0, Math.min(100, yAxis.getValueForPixel(y))); wpInput.value = newVal.toFixed(0); wpSlider.value = newVal.toFixed(0); }
    updateGraphAndData(); 
});

const stopDragging = () => { draggingElement = null; };
canvas.addEventListener('mouseup', stopDragging); canvas.addEventListener('mouseleave', stopDragging);

/* 9. 최초 실행 */
updateGraphAndData();