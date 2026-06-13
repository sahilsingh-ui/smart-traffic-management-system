// Smart Traffic Management Dashboard - Core Engine

// Document Ready
document.addEventListener('DOMContentLoaded', () => {
  // State variables
  const state = {
    roads: {
      north: 45,
      south: 35,
      east: 25,
      west: 30
    },
    queues: {
      north: 0,
      south: 0,
      east: 0,
      west: 0
    },
    healthScore: 88,
    congestionLevel: 38,
    totalVehicles: 1420,
    busiestRoad: 'North Road',
    lightPhase: 0, // 0: NS Green, 1: NS Yellow, 2: EW Green, 3: EW Yellow
    lightTimer: 0, // seconds remaining in current light phase
    phaseDurations: {
      nsGreen: 30,
      nsYellow: 4,
      ewGreen: 25,
      ewYellow: 4
    },
    emergency: {
      active: false,
      type: null, // 'ambulance', 'fire', 'police'
      direction: null // 'north', 'south', 'east', 'west'
    },
    cars: [],
    historyData: Array.from({ length: 15 }, (_, i) => 30 + Math.random() * 15),
    forecastData: Array.from({ length: 15 }, (_, i) => 25 + Math.random() * 10),
    sparklineData: Array.from({ length: 10 }, () => 1200 + Math.floor(Math.random() * 300))
  };

  // Cache DOM elements
  const el = {
    clock: document.getElementById('clock-timestamp'),
    systemStatusBadge: document.getElementById('system-status-badge'),
    systemStatusText: document.querySelector('#system-status-badge .badge-text'),
    healthValue: document.getElementById('health-value'),
    healthGauge: document.getElementById('health-gauge-value'),
    congestionValue: document.getElementById('congestion-value'),
    congestionStatus: document.getElementById('congestion-status'),
    congestionProgress: document.getElementById('congestion-progress'),
    totalVehiclesValue: document.getElementById('total-vehicles-value'),
    busiestRoadName: document.getElementById('busiest-road-name'),
    busiestRoadLoad: document.getElementById('busiest-road-load'),
    busiestRoadFill: document.getElementById('busiest-road-fill'),
    
    // Sliders
    inputNorth: document.getElementById('input-north'),
    inputSouth: document.getElementById('input-south'),
    inputEast: document.getElementById('input-east'),
    inputWest: document.getElementById('input-west'),
    valNorth: document.getElementById('val-north'),
    valSouth: document.getElementById('val-south'),
    valEast: document.getElementById('val-east'),
    valWest: document.getElementById('val-west'),
    
    // Optimization Displays
    timeValNorth: document.getElementById('time-val-north'),
    timeValSouth: document.getElementById('time-val-south'),
    timeValEast: document.getElementById('time-val-east'),
    timeValWest: document.getElementById('time-val-west'),
    barValNorth: document.getElementById('bar-val-north'),
    barValSouth: document.getElementById('bar-val-south'),
    barValEast: document.getElementById('bar-val-east'),
    barValWest: document.getElementById('bar-val-west'),
    priorityRoadAlertName: document.getElementById('priority-road-alert-name'),
    
    // Routing Panel
    leastCongestedRoute: document.getElementById('least-congested-route'),
    leastCongestedTime: document.getElementById('least-congested-time'),
    suggestedDiversion: document.getElementById('suggested-diversion'),
    suggestedDiversionDesc: document.getElementById('suggested-diversion-desc'),
    suggestedDiversionStatus: document.getElementById('suggested-diversion-status'),
    
    // Emergency Panel Buttons
    btnAmbulance: document.getElementById('btn-override-ambulance'),
    btnFire: document.getElementById('btn-override-fire'),
    btnPolice: document.getElementById('btn-override-police'),
    statusAmbulance: document.getElementById('status-override-ambulance'),
    statusFire: document.getElementById('status-override-fire'),
    statusPolice: document.getElementById('status-override-police'),
    preemptionBanner: document.getElementById('preemption-banner'),
    preemptionDesc: document.getElementById('preemption-banner-desc'),
    btnCancelPreemption: document.getElementById('btn-cancel-preemption'),
    
    // HUD queues
    qNorth: document.getElementById('q-north'),
    qSouth: document.getElementById('q-south'),
    qEast: document.getElementById('q-east'),
    qWest: document.getElementById('q-west'),
    
    // Map / Layer
    carLayer: document.getElementById('car-layer'),
    mapContainer: document.getElementById('map-container')
  };

  // 1. Initialize charts
  let charts = {};
  
  function initCharts() {
    // Traffic Load Distribution Donut Chart
    const ctxDist = document.getElementById('distribution-chart').getContext('2d');
    charts.distribution = new Chart(ctxDist, {
      type: 'doughnut',
      data: {
        labels: ['North', 'South', 'East', 'West'],
        datasets: [{
          data: [state.roads.north, state.roads.south, state.roads.east, state.roads.west],
          backgroundColor: [
            '#2563EB', // Primary Blue
            '#1E40AF', // Dark Blue
            '#22C55E', // Success Green
            '#F59E0B'  // Warning Orange
          ],
          borderWidth: 2,
          borderColor: '#FFFFFF'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'right',
            labels: {
              boxWidth: 10,
              font: {
                family: 'Plus Jakarta Sans',
                size: 10,
                weight: '600'
              },
              color: '#64748B'
            }
          },
          tooltip: {
            callbacks: {
              label: (item) => ` ${item.label}: ${item.raw}% Load`
            }
          }
        },
        cutout: '70%'
      }
    });

    // Sparkline Chart (Mini KPI Line)
    const ctxSpark = document.getElementById('vehicles-sparkline').getContext('2d');
    charts.sparkline = new Chart(ctxSpark, {
      type: 'line',
      data: {
        labels: state.sparklineData.map((_, i) => i),
        datasets: [{
          data: state.sparklineData,
          borderColor: '#2563EB',
          borderWidth: 2,
          fill: false,
          tension: 0.4,
          pointRadius: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          x: { display: false },
          y: { display: false }
        }
      }
    });

    // Congestion History and AI Optimization Forecast Chart
    const ctxHist = document.getElementById('congestion-history-chart').getContext('2d');
    charts.history = new Chart(ctxHist, {
      type: 'line',
      data: {
        labels: Array.from({ length: 15 }, (_, i) => `${15 - i}m ago`),
        datasets: [
          {
            label: 'Actual Congestion (System Load)',
            data: state.historyData,
            borderColor: '#EF4444',
            backgroundColor: 'rgba(239, 68, 68, 0.05)',
            borderWidth: 2,
            fill: true,
            tension: 0.35,
            pointBackgroundColor: '#EF4444',
            pointRadius: 2
          },
          {
            label: 'AI Preemptive Optimization Path',
            data: state.forecastData,
            borderColor: '#22C55E',
            borderWidth: 2,
            borderDash: [5, 4],
            fill: false,
            tension: 0.35,
            pointBackgroundColor: '#22C55E',
            pointRadius: 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: {
              boxWidth: 12,
              font: { family: 'Plus Jakarta Sans', size: 10, weight: '600' },
              color: '#64748B'
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { family: 'Plus Jakarta Sans', size: 9 }, color: '#64748B' }
          },
          y: {
            min: 0,
            max: 100,
            grid: { color: 'rgba(148, 163, 184, 0.1)' },
            ticks: { font: { family: 'Plus Jakarta Sans', size: 9 }, color: '#64748B', stepSize: 20 }
          }
        }
      }
    });
  }

  // 2. Real-time Calculations & UI Binder
  function calculateMetrics() {
    // Average load of all 4 roads
    const roadLoads = [state.roads.north, state.roads.south, state.roads.east, state.roads.west];
    const avgLoad = roadLoads.reduce((a, b) => a + b, 0) / 4;
    state.congestionLevel = Math.round(avgLoad);

    // Busiest road detection
    const roadKeys = ['north', 'south', 'east', 'west'];
    const roadNames = { north: 'North Road', south: 'South Road', east: 'East Road', west: 'West Road' };
    
    let maxVal = -1;
    let busiest = 'north';
    roadKeys.forEach(k => {
      if (state.roads[k] > maxVal) {
        maxVal = state.roads[k];
        busiest = k;
      }
    });
    state.busiestRoad = roadNames[busiest];

    // Priority allocation
    el.priorityRoadAlertName.textContent = state.busiestRoad;
    
    // Dynamic green times recommended (in seconds, ranging from 15 to 60)
    const totalGreenTime = 100; // sum pool
    const totalSliders = roadLoads.reduce((a, b) => a + b, 0);
    
    roadKeys.forEach(k => {
      const share = state.roads[k] / totalSliders;
      const computedSecs = Math.round(15 + share * 45);
      
      const timeValNode = document.getElementById(`time-val-${k}`);
      const barValNode = document.getElementById(`bar-val-${k}`);
      if (timeValNode && barValNode) {
        timeValNode.textContent = `${computedSecs}s`;
        barValNode.style.width = `${(computedSecs / 60) * 100}%`;
      }
      
      // Cache phase durations for traffic cycles
      if (k === 'north' || k === 'south') {
        state.phaseDurations.nsGreen = Math.max(state.phaseDurations.nsGreen, computedSecs);
      } else {
        state.phaseDurations.ewGreen = Math.max(state.phaseDurations.ewGreen, computedSecs);
      }
    });

    // Traffic Health Score formula
    // Starts at 100, drops with queues, congestion, and emergency overrides
    let totalQueuedCars = state.queues.north + state.queues.south + state.queues.east + state.queues.west;
    let score = 100 - (state.congestionLevel * 0.5) - (totalQueuedCars * 2);
    if (state.emergency.active) {
      score -= 15; // penalty for blocking lanes
    }
    state.healthScore = Math.max(10, Math.min(100, Math.round(score)));

    // Total vehicles projection
    state.totalVehicles = Math.round(state.cars.length * 28 + 1150 + Math.random() * 20);

    // Route recommendations dynamic logic
    // Sort roads from least loaded to most
    const sortedRoads = [...roadKeys].sort((a, b) => state.roads[a] - state.roads[b]);
    const lowestRoad1 = roadNames[sortedRoads[0]];
    const lowestRoad2 = roadNames[sortedRoads[1]];
    
    el.leastCongestedRoute.textContent = `${lowestRoad1} Bypass Link`;
    el.leastCongestedTime.textContent = 'Optimized Flow';
    
    const busiestKey = busiest;
    if (state.roads[busiestKey] > 65) {
      el.suggestedDiversion.textContent = `Divert ${busiestKey.toUpperCase()} Traffic to ${roadNames[sortedRoads[0]]}`;
      el.suggestedDiversionDesc.textContent = `Avoid heavy bottlenecking on ${roadNames[busiestKey]}. Expected travel savings: ~9 mins.`;
      el.suggestedDiversionStatus.className = 'route-action-badge warning';
      el.suggestedDiversionStatus.textContent = 'Active Advisory';
    } else {
      el.suggestedDiversion.textContent = 'No Advisories Required';
      el.suggestedDiversionDesc.textContent = 'Traffic volumes below optimization triggers. Keep current routes.';
      el.suggestedDiversionStatus.className = 'route-action-badge status-success';
      el.suggestedDiversionStatus.textContent = 'Clear Route';
    }

    // Refresh telemetry displays
    updateHUDDisplays();
  }

  function updateHUDDisplays() {
    // Health gauge stroke
    el.healthValue.textContent = state.healthScore;
    const dashOffset = 100 - state.healthScore;
    el.healthGauge.setAttribute('stroke-dasharray', `${state.healthScore}, 100`);
    
    // Change health gauge color depending on value
    if (state.healthScore > 80) {
      el.healthGauge.style.stroke = 'var(--color-success)';
    } else if (state.healthScore > 50) {
      el.healthGauge.style.stroke = 'var(--color-warning)';
    } else {
      el.healthGauge.style.stroke = 'var(--color-critical)';
    }

    // Congestion Level
    el.congestionValue.textContent = `${state.congestionLevel}%`;
    el.congestionProgress.style.width = `${state.congestionLevel}%`;
    
    if (state.congestionLevel < 35) {
      el.congestionStatus.textContent = 'Optimal Flow';
      el.congestionStatus.className = 'metric-status status-success';
      el.congestionProgress.style.backgroundColor = 'var(--color-success)';
    } else if (state.congestionLevel < 65) {
      el.congestionStatus.textContent = 'Normal Flow';
      el.congestionStatus.className = 'metric-status status-warning';
      el.congestionProgress.style.backgroundColor = 'var(--color-warning)';
    } else {
      el.congestionStatus.textContent = 'Critical Congestion';
      el.congestionStatus.className = 'metric-status status-danger';
      el.congestionProgress.style.backgroundColor = 'var(--color-critical)';
    }

    // Active vehicles UI counting animation
    el.totalVehiclesValue.textContent = state.totalVehicles.toLocaleString();

    // Busiest road details
    el.busiestRoadName.textContent = state.busiestRoad;
    const busyKey = Object.keys(state.roads).find(k => {
      const names = { north: 'North Road', south: 'South Road', east: 'East Road', west: 'West Road' };
      return names[k] === state.busiestRoad;
    });
    
    const busyVal = state.roads[busyKey] || 0;
    el.busiestRoadLoad.textContent = `${busyVal}% Cap.`;
    el.busiestRoadFill.style.width = `${busyVal}%`;
    
    if (busyVal > 75) {
      el.busiestRoadLoad.className = 'metric-status status-danger';
      el.busiestRoadFill.className = 'mini-bar-fill fill-danger';
    } else if (busyVal > 45) {
      el.busiestRoadLoad.className = 'metric-status status-warning';
      el.busiestRoadFill.className = 'mini-bar-fill fill-warning';
      el.busiestRoadFill.style.backgroundColor = 'var(--color-warning)';
    } else {
      el.busiestRoadLoad.className = 'metric-status status-success';
      el.busiestRoadFill.className = 'mini-bar-fill fill-success';
      el.busiestRoadFill.style.backgroundColor = 'var(--color-success)';
    }

    // Queues telemetry text on simulator overlay
    el.qNorth.textContent = `Q: ${state.queues.north}`;
    el.qSouth.textContent = `Q: ${state.queues.south}`;
    el.qEast.textContent = `Q: ${state.queues.east}`;
    el.qWest.textContent = `Q: ${state.queues.west}`;

    // Dynamic Chart load triggers
    if (charts.distribution) {
      charts.distribution.data.datasets[0].data = [
        state.roads.north,
        state.roads.south,
        state.roads.east,
        state.roads.west
      ];
      charts.distribution.update('none');
    }
  }

  // Bind slider controls
  function setupSliders() {
    const directions = ['north', 'south', 'east', 'west'];
    directions.forEach(dir => {
      const slider = el[`input${dir.charAt(0).toUpperCase() + dir.slice(1)}`];
      const display = el[`val${dir.charAt(0).toUpperCase() + dir.slice(1)}`];
      
      slider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        state.roads[dir] = val;
        display.textContent = val;
        calculateMetrics();
      });
    });
  }

  // 3. Traffic Simulation Engine & Mechanics
  class Car {
    constructor(origin, isEmergency = false, emergencyType = '') {
      this.id = Math.random().toString(36).substr(2, 9);
      this.origin = origin; // 'N', 'S', 'E', 'W'
      this.isEmergency = isEmergency;
      this.emergencyType = emergencyType;
      
      // Position parameters mapped to layout dimensions (440 x 440 grid)
      // SOUTHBOUND (N ingress)
      if (origin === 'N') {
        this.x = 192;
        this.y = -20;
        this.vx = 0;
        this.vy = 1;
        this.lane = 'SB';
        this.stopLine = 140;
      }
      // NORTHBOUND (S ingress)
      else if (origin === 'S') {
        this.x = 242;
        this.y = 460;
        this.vx = 0;
        this.vy = -1;
        this.lane = 'NB';
        this.stopLine = 285;
      }
      // EASTBOUND (W ingress)
      else if (origin === 'W') {
        this.x = -20;
        this.y = 242;
        this.vx = 1;
        this.vy = 0;
        this.lane = 'EB';
        this.stopLine = 140;
      }
      // WESTBOUND (E ingress)
      else if (origin === 'E') {
        this.x = 460;
        this.y = 192;
        this.vx = -1;
        this.vy = 0;
        this.lane = 'WB';
        this.stopLine = 285;
      }

      this.width = (origin === 'N' || origin === 'S') ? 11 : 6;
      this.height = (origin === 'N' || origin === 'S') ? 6 : 11;
      
      if (isEmergency) {
        this.width = (origin === 'N' || origin === 'S') ? 14 : 8;
        this.height = (origin === 'N' || origin === 'S') ? 8 : 14;
      }

      this.speed = isEmergency ? 4.5 : (1.8 + Math.random() * 0.8);
      this.active = true;
      this.createDomElement();
    }

    createDomElement() {
      this.domElement = document.createElement('div');
      this.domElement.className = 'car';
      if (this.isEmergency) {
        this.domElement.classList.add('emergency-car');
      } else if (Math.random() > 0.7) {
        this.domElement.classList.add('heavy-car'); // Yellow transport
      }
      
      if (this.origin === 'E' || this.origin === 'W') {
        this.domElement.classList.add('east-west');
      }
      
      this.domElement.style.width = `${this.width}px`;
      this.domElement.style.height = `${this.height}px`;
      this.updateDomPosition();
      el.carLayer.appendChild(this.domElement);
    }

    updateDomPosition() {
      // Offset by half dimensions to draw centered
      this.domElement.style.left = `${this.x - this.width / 2}px`;
      this.domElement.style.top = `${this.y - this.height / 2}px`;
    }

    move(trafficLightsState, frontCar) {
      let canMove = true;

      // Emergency cars bypass all red lights
      if (!this.isEmergency) {
        // Stop check at red light
        const lightIsRedOrYellow = getLightState(this.origin, trafficLightsState);
        
        if (lightIsRedOrYellow) {
          // Check if before stop line
          const reachedStop = checkBeforeLine(this.origin, this.x, this.y, this.stopLine);
          if (reachedStop) {
            canMove = false;
          }
        }

        // Keep distance from the car in front (basic queue logic)
        if (canMove && frontCar) {
          const distance = checkDistance(this.origin, this.x, this.y, frontCar.x, frontCar.y);
          if (distance < 24) {
            canMove = false;
          }
        }
      } else {
        // Emergency cars still buffer very closely behind civilian cars to push them, or civilian cars magically teleport
        if (frontCar) {
          const distance = checkDistance(this.origin, this.x, this.y, frontCar.x, frontCar.y);
          if (distance < 14) {
            canMove = false;
          }
        }
      }

      if (canMove) {
        this.x += this.vx * this.speed;
        this.y += this.vy * this.speed;
        this.updateDomPosition();
      }

      // Check bounds to terminate car
      if (this.x < -40 || this.x > 480 || this.y < -40 || this.y > 480) {
        this.active = false;
        this.destroy();
      }
    }

    destroy() {
      if (this.domElement && this.domElement.parentNode) {
        this.domElement.parentNode.removeChild(this.domElement);
      }
    }
  }

  // Physics helper: determines if car is stopped by light
  function getLightState(origin, phase) {
    // Phase mapping:
    // 0: NS Green (EW Red)
    // 1: NS Yellow (EW Red)
    // 2: EW Green (NS Red)
    // 3: EW Yellow (NS Red)
    if (origin === 'N' || origin === 'S') {
      return phase >= 2; // Red during EW phases
    } else {
      return phase <= 1; // Red during NS phases
    }
  }

  function checkBeforeLine(origin, x, y, stopLine) {
    const margin = 10;
    if (origin === 'N') {
      return (y < stopLine && y + margin >= stopLine);
    }
    if (origin === 'S') {
      return (y > stopLine && y - margin <= stopLine);
    }
    if (origin === 'W') {
      return (x < stopLine && x + margin >= stopLine);
    }
    if (origin === 'E') {
      return (x > stopLine && x - margin <= stopLine);
    }
    return false;
  }

  function checkDistance(origin, x1, y1, x2, y2) {
    if (origin === 'N') return (y2 - y1);
    if (origin === 'S') return (y1 - y2);
    if (origin === 'W') return (x2 - x1);
    if (origin === 'E') return (x1 - x2);
    return 999;
  }

  // 4. Signal Light Controller State Loop
  let lastLightTime = Date.now();
  state.lightTimer = state.phaseDurations.nsGreen;

  function updateTrafficLights() {
    if (state.emergency.active) {
      // Manual control override: lock green wave for responder
      forceEmergencyLightPhase();
      return;
    }

    const elapsed = (Date.now() - lastLightTime) / 1000;
    if (elapsed >= 1) {
      state.lightTimer--;
      lastLightTime = Date.now();

      if (state.lightTimer <= 0) {
        // Transition phase
        state.lightPhase = (state.lightPhase + 1) % 4;
        
        // Load duration for new phase
        if (state.lightPhase === 0) {
          state.lightTimer = state.phaseDurations.nsGreen;
        } else if (state.lightPhase === 1) {
          state.lightTimer = state.phaseDurations.nsYellow;
        } else if (state.lightPhase === 2) {
          state.lightTimer = state.phaseDurations.ewGreen;
        } else if (state.lightPhase === 3) {
          state.lightTimer = state.phaseDurations.ewYellow;
        }
      }

      // Visualise lights
      renderLightsUI();
    }
  }

  function renderLightsUI() {
    const northLights = document.getElementById('light-box-north').children;
    const southLights = document.getElementById('light-box-south').children;
    const eastLights = document.getElementById('light-box-east').children;
    const westLights = document.getElementById('light-box-west').children;

    // Reset all
    Array.from(northLights).forEach(c => c.classList.remove('active'));
    Array.from(southLights).forEach(c => c.classList.remove('active'));
    Array.from(eastLights).forEach(c => c.classList.remove('active'));
    Array.from(westLights).forEach(c => c.classList.remove('active'));

    // Apply active dots based on phase
    if (state.lightPhase === 0) {
      // NS Green
      northLights[2].classList.add('active'); // Green
      southLights[2].classList.add('active'); // Green
      eastLights[0].classList.add('active');  // Red
      westLights[0].classList.add('active');  // Red
    } else if (state.lightPhase === 1) {
      // NS Yellow
      northLights[1].classList.add('active'); // Yellow
      southLights[1].classList.add('active'); // Yellow
      eastLights[0].classList.add('active');  // Red
      westLights[0].classList.add('active');  // Red
    } else if (state.lightPhase === 2) {
      // EW Green
      northLights[0].classList.add('active'); // Red
      southLights[0].classList.add('active'); // Red
      eastLights[2].classList.add('active');  // Green
      westLights[2].classList.add('active');  // Green
    } else if (state.lightPhase === 3) {
      // EW Yellow
      northLights[0].classList.add('active'); // Red
      southLights[0].classList.add('active'); // Red
      eastLights[1].classList.add('active');  // Yellow
      westLights[1].classList.add('active');  // Yellow
    }
  }

  function forceEmergencyLightPhase() {
    const northLights = document.getElementById('light-box-north').children;
    const southLights = document.getElementById('light-box-south').children;
    const eastLights = document.getElementById('light-box-east').children;
    const westLights = document.getElementById('light-box-west').children;

    Array.from(northLights).forEach(c => c.classList.remove('active'));
    Array.from(southLights).forEach(c => c.classList.remove('active'));
    Array.from(eastLights).forEach(c => c.classList.remove('active'));
    Array.from(westLights).forEach(c => c.classList.remove('active'));

    // Set green wave path, lock red on the other roads
    if (state.emergency.direction === 'north') {
      // Southbound gets green wave
      northLights[2].classList.add('active'); // Green
      southLights[0].classList.add('active'); // Red
      eastLights[0].classList.add('active');  // Red
      westLights[0].classList.add('active');  // Red
      state.lightPhase = 0; // mimic NS Green logic
    } else if (state.emergency.direction === 'south') {
      // Northbound gets green wave
      northLights[0].classList.add('active'); // Red
      southLights[2].classList.add('active'); // Green
      eastLights[0].classList.add('active');  // Red
      westLights[0].classList.add('active');  // Red
      state.lightPhase = 0;
    } else if (state.emergency.direction === 'east') {
      // Westbound gets green wave
      northLights[0].classList.add('active'); // Red
      southLights[0].classList.add('active'); // Red
      eastLights[2].classList.add('active');  // Green
      westLights[0].classList.add('active');  // Red
      state.lightPhase = 2; // mimic EW Green logic
    } else if (state.emergency.direction === 'west') {
      // Eastbound gets green wave
      northLights[0].classList.add('active'); // Red
      southLights[0].classList.add('active'); // Red
      eastLights[0].classList.add('active');  // Red
      westLights[2].classList.add('active');  // Green
      state.lightPhase = 2;
    }
  }

  // 5. Spawning, Physics Engine Animation Loop
  let spawnTimers = { N: 0, S: 0, E: 0, W: 0 };
  
  function animationLoop() {
    updateTrafficLights();

    // Dynamically update calculations
    // Map queue metrics based on cars speed === 0
    const currentQueues = { north: 0, south: 0, east: 0, west: 0 };
    const ingressMap = { N: 'north', S: 'south', E: 'east', W: 'west' };

    // Separate cars by lane to check queue structures
    const laneCars = { N: [], S: [], E: [], W: [] };
    state.cars.forEach(car => {
      laneCars[car.origin].push(car);
    });

    // Sort cars by position in lane relative to stop line to enable proper queueing
    // N goes top -> bottom (increasing Y)
    laneCars['N'].sort((a, b) => b.y - a.y);
    // S goes bottom -> top (decreasing Y)
    laneCars['S'].sort((a, b) => a.y - b.y);
    // W goes left -> right (increasing X)
    laneCars['W'].sort((a, b) => b.x - a.x);
    // E goes right -> left (decreasing X)
    laneCars['E'].sort((a, b) => a.x - b.x);

    // Apply movement update and calculate speeds
    state.cars.forEach(car => {
      const idx = laneCars[car.origin].indexOf(car);
      // Car in front is the one with smaller index (closer to center)
      const frontCar = idx > 0 ? laneCars[car.origin][idx - 1] : null;
      
      car.move(state.lightPhase, frontCar);

      // Log stop telemetry
      if (car.speed > 0 && Math.abs(car.x - car.stopLine) < 80) {
        // If speed is not moving or stuck behind stop line
        // A simple check if the car actually stopped
        const stoppedCheck = checkDistance(car.origin, car.x, car.y, car.stopLine);
        if (stoppedCheck && getLightState(car.origin, state.lightPhase)) {
          // Stopped checking
        }
      }
    });

    // Recalculate queue counters based on cars that are virtually stopped (dx < 0.2)
    state.cars.forEach(car => {
      // Simple metric: if car is behind stop line and speed is zero or halted by frontCar
      const key = ingressMap[car.origin];
      
      const lightBlocked = getLightState(car.origin, state.lightPhase);
      const isBefore = isCarBeforeStop(car.origin, car.x, car.y, car.stopLine);
      
      if (isBefore && (lightBlocked || isQueuedBehind(car, laneCars[car.origin]))) {
        currentQueues[key]++;
      }
    });

    state.queues = currentQueues;

    // Filter out inactive cars
    state.cars = state.cars.filter(car => car.active);

    // Vehicle Spawn Logic based on inputs (tick loops)
    const dirs = ['N', 'S', 'E', 'W'];
    dirs.forEach(d => {
      const sliderVal = state.roads[ingressMap[d]]; // 10 to 100
      const spawnInterval = Math.max(15, 120 - sliderVal); // higher slider -> faster spawn (smaller frame gap)
      
      spawnTimers[d]++;
      if (spawnTimers[d] >= spawnInterval) {
        // Check lane density to prevent absolute overlaps at spawn point
        const carsInLane = laneCars[d];
        const clearToSpawn = carsInLane.length === 0 || 
          checkDistanceFromSpawn(d, carsInLane[carsInLane.length - 1]);

        if (clearToSpawn) {
          const newCar = new Car(d);
          state.cars.push(newCar);
          spawnTimers[d] = 0;
        }
      }
    });

    requestAnimationFrame(animationLoop);
  }

  function isCarBeforeStop(origin, x, y, stopLine) {
    if (origin === 'N') return y < stopLine;
    if (origin === 'S') return y > stopLine;
    if (origin === 'W') return x < stopLine;
    if (origin === 'E') return x > stopLine;
    return false;
  }

  function isQueuedBehind(car, queue) {
    const idx = queue.indexOf(car);
    if (idx === 0) {
      // First car: stopped if near stop line and light red
      const dist = checkDistance(car.origin, car.x, car.y, car.stopLine);
      return dist >= 0 && dist < 20;
    }
    // Stopped if within 25px of the car in front
    const front = queue[idx - 1];
    const dist = checkDistance(car.origin, car.x, car.y, front.x, front.y);
    return dist >= 0 && dist < 26;
  }

  function checkDistanceFromSpawn(origin, lastCar) {
    const minSpawnGap = 32;
    if (origin === 'N') return lastCar.y > minSpawnGap;
    if (origin === 'S') return lastCar.y < (440 - minSpawnGap);
    if (origin === 'W') return lastCar.x > minSpawnGap;
    if (origin === 'E') return lastCar.x < (440 - minSpawnGap);
    return true;
  }

  // 6. Emergency Override Actions Setup
  function setupEmergencyOverrides() {
    const overrides = [
      { btn: el.btnAmbulance, type: 'ambulance', dir: 'north', status: el.statusAmbulance, text: 'AMBULANCE PATH' },
      { btn: el.btnFire, type: 'fire', dir: 'south', status: el.statusFire, text: 'FIRE ROUTE LOCKED' },
      { btn: el.btnPolice, type: 'police', dir: 'east', status: el.statusPolice, text: 'POLICE PREEMPTION' }
    ];

    overrides.forEach(item => {
      item.btn.addEventListener('click', () => {
        // Toggle off if clicking the already active one
        if (state.emergency.active && state.emergency.type === item.type) {
          deactivateEmergency();
          return;
        }

        // Enable preemption
        activateEmergency(item.type, item.dir, item.text);
      });
    });

    el.btnCancelPreemption.addEventListener('click', () => {
      deactivateEmergency();
    });
  }

  function activateEmergency(type, direction, text) {
    state.emergency.active = true;
    state.emergency.type = type;
    state.emergency.direction = direction;

    // UI Updates
    el.systemStatusBadge.className = 'status-badge critical';
    el.systemStatusText.textContent = 'EMERGENCY PREEMPTION ACTIVE';
    
    // Reset all override buttons styles
    [el.btnAmbulance, el.btnFire, el.btnPolice].forEach(btn => btn.classList.remove('active'));
    [el.statusAmbulance, el.statusFire, el.statusPolice].forEach(st => st.textContent = 'STANDBY');

    // Make target active
    if (type === 'ambulance') {
      el.btnAmbulance.classList.add('active');
      el.statusAmbulance.textContent = 'ACTIVE PREEMPTION';
    } else if (type === 'fire') {
      el.btnFire.classList.add('active');
      el.statusFire.textContent = 'ACTIVE PREEMPTION';
    } else if (type === 'police') {
      el.btnPolice.classList.add('active');
      el.statusPolice.textContent = 'ACTIVE PREEMPTION';
    }

    // Display banner alert overlay
    el.preemptionDesc.textContent = `${text} locked. Immediate intersection override enforced. Conflicting lanes held.`;
    el.preemptionBanner.style.display = 'flex';

    // Instantly force green path lights
    forceEmergencyLightPhase();

    // Spawn emergency car immediately
    const originMap = { north: 'N', south: 'S', east: 'E', west: 'W' };
    const emergencyCar = new Car(originMap[direction], true, type);
    state.cars.push(emergencyCar);

    // Auto calculate telemetry
    calculateMetrics();
  }

  function deactivateEmergency() {
    state.emergency.active = false;
    state.emergency.type = null;
    state.emergency.direction = null;

    // Reset UI
    el.systemStatusBadge.className = 'status-badge';
    el.systemStatusText.textContent = 'SYSTEM ONLINE';
    
    [el.btnAmbulance, el.btnFire, el.btnPolice].forEach(btn => btn.classList.remove('active'));
    [el.statusAmbulance, el.statusFire, el.statusPolice].forEach(st => st.textContent = 'STANDBY');

    el.preemptionBanner.style.display = 'none';
    
    // Reset timers to kick back to default NS phase
    state.lightPhase = 0;
    state.lightTimer = state.phaseDurations.nsGreen;
    lastLightTime = Date.now();
    renderLightsUI();
    calculateMetrics();
  }

  // 7. Background Telemetry Updates
  function startBackgroundTelemetry() {
    // Clock timestamp update (real time seconds ticking)
    setInterval(() => {
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0];
      el.clock.textContent = timeStr;
    }, 1000);

    // Feed historical chart periodically (every 5 seconds)
    setInterval(() => {
      // Shift actual history
      state.historyData.shift();
      // Calculate active fluctuation based on current congestion
      const fluctuation = (Math.random() - 0.5) * 6;
      const newActual = Math.max(10, Math.min(95, state.congestionLevel + fluctuation));
      state.historyData.push(newActual);

      // Forecast optimized path drops relative to optimal settings
      state.forecastData.shift();
      const idealForecast = Math.max(5, state.congestionLevel * 0.75 + (Math.random() - 0.5) * 3);
      state.forecastData.push(idealForecast);

      // Refresh sparkline data
      state.sparklineData.shift();
      state.sparklineData.push(1100 + Math.floor(Math.random() * 400));

      // Update charts DOM
      if (charts.history) {
        charts.history.update('none');
      }
      if (charts.sparkline) {
        charts.sparkline.update('none');
      }
      
      calculateMetrics();
    }, 4000);
  }

  // Initializers
  setupSliders();
  setupEmergencyOverrides();
  initCharts();
  calculateMetrics();
  startBackgroundTelemetry();
  
  // Kickstart animation frames loop
  requestAnimationFrame(animationLoop);
});