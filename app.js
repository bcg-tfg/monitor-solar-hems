/* ============================================
   SOLAR MONITOR HEMS - APPLICATION LOGIC
   All calculations and UI updates
   ============================================ */

// ============================================
// CONFIGURATION CONSTANTS
// ============================================

const CONFIG = {
    // Installation specs (from PVGIS)
    // Latitude: 40.133, Longitude: -3.974
    // Fixed slope: 25°, Azimuth: 0° (South)
    POTENCIA_INSTALADA: 4.0,        // kWp
    EFICIENCIA_SISTEMA: 0.86,        // 86% (14% losses as per PVGIS)

    // PVGIS Monthly Production Data (E_d = kWh/day)
    // Source: PVGIS-SARAH3, Location: 40.133, -3.974, Slope: 25°, Azimuth: 0°
    PRODUCCION_DIARIA_PVGIS: {
        1: 12.33, 2: 15.30, 3: 17.58, 4: 19.76, 5: 21.12, 6: 22.10,
        7: 23.07, 8: 22.02, 9: 19.69, 10: 15.97, 11: 12.68, 12: 11.46
    },

    // PVGIS Monthly Irradiation (kWh/m²/day on module plane)
    IRRADIACION_DIARIA_PVGIS: {
        1: 3.68, 2: 4.65, 3: 5.46, 4: 6.31, 5: 6.94, 6: 7.48,
        7: 7.97, 8: 7.57, 9: 6.54, 10: 5.11, 11: 3.86, 12: 3.44
    },

    // Consumption patterns for weekend house
    CONSUMO_STANDBY: 0.030,          // kW - Only standby during weekdays
    CONSUMO_BASE_ACTIVO: 0.1,        // kW - Base load (0.1 kWh per hour)

    // Summer months (continuous use June-September)
    MESES_VERANO: [6, 7, 8, 9],

    // Economic
    PRECIO_COMPRA: 0.20,             // €/kWh (buy from grid)
    PRECIO_VENTA: 0.06,              // €/kWh (sell to grid)

    // Battery configuration (5 kWh)
    BATERIA_CAPACIDAD: 5.0,          // kWh - Total battery capacity
    BATERIA_EFICIENCIA: 0.95,        // 95% round-trip efficiency
    BATERIA_POTENCIA_MAX: 2.5,       // kW - Max charge/discharge rate
    BATERIA_SOC_MIN: 10,             // % - Minimum state of charge
    BATERIA_SOC_MAX: 100,            // % - Maximum state of charge

    // Climate thresholds
    TEMP_AC_THRESHOLD: 26,           // °C - AC activates above this
    TEMP_HEAT_THRESHOLD: 18,         // °C - Heating activates below this

    // 4 climate units (both for heating and cooling)
    NUM_UNIDADES_CLIMA: 4,
    CONSUMO_UNIDAD_AC: 1.0,          // kW per AC unit
    CONSUMO_UNIDAD_CALEFACCION: 1.5, // kW per heating unit

    // Monthly temperature data from TMY (Typical Meteorological Year)
    // Extracted from dry bulb temperature chart
    TEMP_MEDIA_MENSUAL: {
        1: 4, 2: 7, 3: 10, 4: 13, 5: 18, 6: 24,
        7: 30, 8: 29, 9: 23, 10: 16, 11: 9, 12: 5
    },

    // Temperature min/max for realistic daily variation
    TEMP_MIN_MENSUAL: {
        1: -5, 2: -2, 3: 2, 4: 5, 5: 10, 6: 15,
        7: 20, 8: 20, 9: 14, 10: 8, 11: 2, 12: -2
    },

    TEMP_MAX_MENSUAL: {
        1: 12, 2: 15, 3: 18, 4: 20, 5: 25, 6: 32,
        7: 40, 8: 38, 9: 32, 10: 24, 11: 15, 12: 12
    },

    // Calculated amplitude from min/max
    AMPLITUD_TERMICA: {
        1: 17, 2: 17, 3: 16, 4: 15, 5: 15, 6: 17,
        7: 20, 8: 18, 9: 18, 10: 16, 11: 13, 12: 14
    },

    // Peak irradiance W/m² from TMY Global Horizontal Irradiance chart
    IRRADIANCIA_PICO_MENSUAL: {
        1: 450, 2: 550, 3: 700, 4: 850, 5: 950, 6: 1000,
        7: 1000, 8: 950, 9: 800, 10: 600, 11: 500, 12: 450
    },

    // Daylight hours by month (calculated from sunrise/sunset at lat 40.133)
    HORAS_LUZ: {
        1: 9.5, 2: 10.5, 3: 12.0, 4: 13.0, 5: 14.0, 6: 14.8,
        7: 14.5, 8: 13.5, 9: 12.2, 10: 11.0, 11: 10.0, 12: 9.3
    },

    // Appliances power consumption
    APARATOS: {
        'ac1': { name: 'Aire acondicionado 1', power: 1.0 },
        'ac2': { name: 'Aire acondicionado 2', power: 1.0 },
        'ac3': { name: 'Aire acondicionado 3', power: 1.0 },
        'ac4': { name: 'Aire acondicionado 4', power: 1.0 },
        'lavadora': { name: 'Lavadora', power: 2.0 },
        'lavavajillas': { name: 'Lavavajillas', power: 1.8 },
        'horno': { name: 'Horno', power: 2.5 },
        'plancha': { name: 'Plancha', power: 1.8 },
        'microondas': { name: 'Microondas', power: 1.2 },
        'secador': { name: 'Secador pelo', power: 1.5 }
    }
};

// ============================================
// USER CONFIGURATION (Overrides CONFIG defaults)
// ============================================

const UserConfig = {
    latitude: 40.133,
    longitude: -3.974,
    locationName: 'Palomeque, Toledo',
    peakPower: 4.0,           // kWp
    hasBattery: true,
    batteryCapacity: 5.0,      // kWh
    baseConsumption: 1.2,      // kW
    appliances: ['ac1', 'ac2', 'ac3', 'ac4', 'lavadora', 'lavavajillas', 'horno', 'plancha', 'microondas', 'secador'],
    appliancePreset: 'typical', // 'typical', 'minimal', 'custom'
    isConfigured: false,       // Flag to show wizard on first visit
    pvgisData: null,           // Cached PVGIS hourly data
    pvgisLastFetch: null,      // Timestamp of last PVGIS fetch
    temperatureData: null      // Cached temperature data from PVGIS (by month/hour)
};

// ============================================
// LOCALSTORAGE MANAGEMENT
// ============================================

const STORAGE_KEY = 'solarMonitorConfig';

function saveUserConfig() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(UserConfig));
        console.log('💾 User configuration saved');
    } catch (e) {
        console.error('Failed to save config:', e);
    }
}

function loadUserConfig() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            Object.assign(UserConfig, parsed);
            console.log('📂 User configuration loaded');
            return true;
        }
    } catch (e) {
        console.error('Failed to load config:', e);
    }
    return false;
}

function applyUserConfigToSystem() {
    // Update CONFIG values with user settings
    CONFIG.POTENCIA_INSTALADA = UserConfig.peakPower;
    CONFIG.BATERIA_CAPACIDAD = UserConfig.hasBattery ? UserConfig.batteryCapacity : 0;
    CONFIG.CONSUMO_BASE_ACTIVO = UserConfig.baseConsumption;

    // Update system info panel
    updateSystemInfoPanel();
}

function updateSystemInfoPanel() {
    // Update sidebar system info with user configuration
    const infoItems = document.querySelectorAll('.system-info .info-item');
    if (infoItems.length >= 4) {
        // Modules
        const numModules = Math.round(UserConfig.peakPower / 0.5); // Assuming 500W modules
        infoItems[0].querySelector('.info-value').textContent = `${numModules} × 500W`;
        // Peak power
        infoItems[1].querySelector('.info-value').textContent = `${UserConfig.peakPower.toFixed(1)} kWp`;
        // Battery
        infoItems[2].querySelector('.info-value').textContent = UserConfig.hasBattery
            ? `${UserConfig.batteryCapacity.toFixed(1)} kWh`
            : 'Sin batería';
        // Annual production estimate (approx 1600 kWh per kWp in Spain)
        const annualProduction = Math.round(UserConfig.peakPower * 1630);
        infoItems[3].querySelector('.info-value').textContent = `${annualProduction.toLocaleString()} kWh`;
    }

    // Update battery section title
    const batteryTitle = document.querySelector('.battery-section h2');
    if (batteryTitle) {
        if (UserConfig.hasBattery) {
            batteryTitle.textContent = `🔋 Estado de Batería (${UserConfig.batteryCapacity} kWh)`;
        } else {
            batteryTitle.textContent = '🔋 Sin batería instalada';
        }
    }

    // Update header location name
    const headerLocationName = document.getElementById('headerLocationName');
    if (headerLocationName && UserConfig.locationName) {
        // Extract just the city name (first part before comma)
        const cityName = UserConfig.locationName.split(',')[0].trim();
        headerLocationName.textContent = cityName;
    }

    // Update footer location name  
    const footerLocationName = document.getElementById('footerLocationName');
    if (footerLocationName && UserConfig.locationName) {
        footerLocationName.textContent = UserConfig.locationName;
    }

    // Update production card peak power display
    const productionPeakPower = document.getElementById('productionPeakPower');
    if (productionPeakPower) {
        productionPeakPower.textContent = UserConfig.peakPower.toFixed(1);
    }

    // Update yearly production estimate
    const yearlyProductionValue = document.getElementById('yearlyProductionValue');
    if (yearlyProductionValue) {
        const yearlyProduction = calculateYearlyProduction();
        yearlyProductionValue.textContent = `${yearlyProduction.toLocaleString('es-ES')} kWh`;
    }
}

/**
 * Calculate estimated yearly production based on PVGIS data or simulation
 */
function calculateYearlyProduction() {
    let totalYearly = 0;
    const daysPerMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

    // For each month (1-12)
    for (let mes = 1; mes <= 12; mes++) {
        let dailyTotal = 0;

        // Sum hourly production for a typical day
        for (let hora = 0; hora < 24; hora++) {
            dailyTotal += calcularProduccionFV(hora, mes);
        }

        // Multiply by days in that month
        totalYearly += dailyTotal * daysPerMonth[mes - 1];
    }

    return Math.round(totalYearly);
}

// ============================================
// PVGIS API INTEGRATION
// ============================================

const PVGIS_API_BASE = 'https://re.jrc.ec.europa.eu/api/v5_3';
// CORS proxy to bypass browser security restrictions
const CORS_PROXY = 'https://api.allorigins.win/get?url=';

/**
 * Fetch hourly PV production data from PVGIS API
 * Uses TMY (Typical Meteorological Year) data
 * Uses CORS proxy to bypass browser security restrictions
 */
async function fetchPVGISData(lat, lon, peakPower) {
    const params = new URLSearchParams({
        lat: lat.toString(),
        lon: lon.toString(),
        peakpower: peakPower.toString(),
        loss: '14',              // 14% system losses
        angle: '25',             // 25° tilt angle
        aspect: '0',             // South facing
        pvcalculation: '1',      // CRITICAL: Request PV power calculation (returns P field)
        outputformat: 'json',
        startyear: '2020',
        endyear: '2020'
    });

    const pvgisUrl = `${PVGIS_API_BASE}/seriescalc?${params}`;
    // Use CORS proxy to bypass browser restrictions
    const proxyUrl = `${CORS_PROXY}${encodeURIComponent(pvgisUrl)}`;

    // Show loading indicator
    showPVGISLoadingStatus('Obteniendo datos solares de PVGIS...');
    console.log(`🌐 Fetching PVGIS data for location: ${lat}, ${lon} with ${peakPower} kWp`);
    console.log(`📍 Location: ${UserConfig.locationName || 'Unknown'}`);

    try {
        const response = await fetch(proxyUrl);

        if (!response.ok) {
            throw new Error(`Proxy error: ${response.status} ${response.statusText}`);
        }

        // Unwrap the CORS proxy response
        const proxyData = await response.json();
        if (!proxyData.contents) {
            throw new Error('Invalid proxy response');
        }

        // Parse the actual PVGIS data
        const data = JSON.parse(proxyData.contents);

        if (!data.outputs || !data.outputs.hourly) {
            throw new Error('PVGIS response missing hourly data');
        }

        console.log(`✅ PVGIS data received: ${data.outputs.hourly.length} hourly records`);
        showPVGISLoadingStatus(`✅ Datos PVGIS para ${UserConfig.locationName || 'tu ubicación'}`, 'success');

        // Log sample data for verification
        const sampleMonth = 7; // July
        const sampleHour = 12; // Noon
        const processed = processPVGISData(data);
        if (processed && processed[sampleMonth]) {
            console.log(`📊 Sample: July at noon = ${processed[sampleMonth][sampleHour]} kW (${UserConfig.locationName})`);
        }

        return processed;
    } catch (error) {
        console.error('❌ PVGIS fetch failed:', error.message);
        showPVGISLoadingStatus(`⚠️ Usando simulación (error PVGIS)`, 'warning');
        return null;
    }
}

/**
 * Show PVGIS loading/status in the UI
 */
function showPVGISLoadingStatus(message, type = 'loading') {
    // Update header status
    const statusEl = document.getElementById('systemStatus');
    if (statusEl) {
        const statusText = statusEl.querySelector('span:last-child');
        const statusDot = statusEl.querySelector('.status-dot');

        if (statusText) {
            statusText.textContent = message;
        }

        if (statusDot) {
            if (type === 'loading') {
                statusDot.style.background = 'var(--warning)';
            } else if (type === 'success') {
                statusDot.style.background = 'var(--success)';
                // Restore original message after 3 seconds
                setTimeout(() => {
                    if (statusText) statusText.textContent = 'Sistema Activo';
                    statusDot.style.background = 'var(--success)';
                }, 3000);
            } else if (type === 'warning') {
                statusDot.style.background = 'var(--warning)';
                setTimeout(() => {
                    if (statusText) statusText.textContent = 'Sistema Activo (simulación)';
                }, 3000);
            }
        }
    }

    console.log(`📢 PVGIS Status: ${message}`);
}

/**
 * Process PVGIS API response into usable hourly data by month
 * Now also extracts temperature data (T2m)
 */
function processPVGISData(data) {
    if (!data.outputs || !data.outputs.hourly) {
        console.error('Invalid PVGIS response structure');
        return null;
    }

    // Organize hourly data by month and hour
    // Structure: pvgisHourly[month][hour] = average power in kW
    const hourlyByMonthHour = {};
    const temperatureByMonthHour = {};
    const counts = {};

    for (let m = 1; m <= 12; m++) {
        hourlyByMonthHour[m] = {};
        temperatureByMonthHour[m] = {};
        counts[m] = {};
        for (let h = 0; h < 24; h++) {
            hourlyByMonthHour[m][h] = 0;
            temperatureByMonthHour[m][h] = 0;
            counts[m][h] = 0;
        }
    }

    // Parse PVGIS hourly data
    data.outputs.hourly.forEach(entry => {
        // Time format: "20200115:0910" (YYYYMMDD:HHMM)
        const timeStr = entry.time;
        const month = parseInt(timeStr.substring(4, 6));
        const hour = parseInt(timeStr.substring(9, 11));
        // Safety check: entry.P may be undefined if pvcalculation was not requested
        const power = typeof entry.P === 'number' ? entry.P / 1000 : 0; // Convert W to kW
        // Temperature at 2m (T2m) in °C
        const temperature = typeof entry.T2m === 'number' ? entry.T2m : null;

        if (month >= 1 && month <= 12 && hour >= 0 && hour < 24) {
            hourlyByMonthHour[month][hour] += power;
            if (temperature !== null) {
                temperatureByMonthHour[month][hour] += temperature;
            }
            counts[month][hour]++;
        }
    });

    // Calculate averages
    for (let m = 1; m <= 12; m++) {
        for (let h = 0; h < 24; h++) {
            if (counts[m][h] > 0) {
                hourlyByMonthHour[m][h] = Math.round((hourlyByMonthHour[m][h] / counts[m][h]) * 100) / 100;
                temperatureByMonthHour[m][h] = Math.round((temperatureByMonthHour[m][h] / counts[m][h]) * 10) / 10;
            }
        }
    }

    // Store temperature data in UserConfig
    UserConfig.temperatureData = temperatureByMonthHour;
    console.log('📊 PVGIS data processed:', hourlyByMonthHour);
    console.log('🌡️ Temperature data extracted for location:', UserConfig.locationName);

    return hourlyByMonthHour;
}

/**
 * Get PV production for a specific month and hour from PVGIS data
 * Falls back to simulation if no PVGIS data available
 */
function getPVGISProduction(month, hour) {
    if (UserConfig.pvgisData && UserConfig.pvgisData[month]) {
        const value = UserConfig.pvgisData[month][hour];
        // Handle NaN and undefined - return null to trigger simulation fallback
        if (value === undefined || value === null || isNaN(value)) {
            return null;
        }
        return value;
    }
    // Fallback to simulation
    return null;
}

/**
 * Initialize PVGIS data (fetch if needed)
 */
async function initializePVGISData() {
    // Check if we need to fetch new data
    const oneWeekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);

    if (!UserConfig.pvgisData || !UserConfig.pvgisLastFetch || UserConfig.pvgisLastFetch < oneWeekAgo) {
        const data = await fetchPVGISData(UserConfig.latitude, UserConfig.longitude, UserConfig.peakPower);
        if (data) {
            UserConfig.pvgisData = data;
            UserConfig.pvgisLastFetch = Date.now();
            saveUserConfig();
        }
    }
}

// ============================================
// GEOCODING (Location Search)
// ============================================

async function searchLocation(query) {
    try {
        // Using Nominatim OpenStreetMap geocoding
        const response = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`,
            { headers: { 'User-Agent': 'SolarMonitorApp/1.0' } }
        );

        if (!response.ok) throw new Error('Geocoding failed');

        const results = await response.json();
        if (results.length > 0) {
            return {
                lat: parseFloat(results[0].lat),
                lon: parseFloat(results[0].lon),
                name: results[0].display_name.split(',').slice(0, 2).join(', ')
            };
        }
    } catch (e) {
        console.error('Geocoding error:', e);
    }
    return null;
}

// ============================================
// ONBOARDING WIZARD
// ============================================

let currentWizardStep = 1;
const totalWizardSteps = 5;

function showOnboardingWizard() {
    const modal = document.getElementById('onboardingModal');
    if (modal) {
        modal.classList.remove('hidden');
        currentWizardStep = 1;
        updateWizardStep();
    }
}

function hideOnboardingWizard() {
    const modal = document.getElementById('onboardingModal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

function updateWizardStep() {
    // Update step indicators
    document.querySelectorAll('.step-indicator .step').forEach((step, index) => {
        const stepNum = index + 1;
        step.classList.remove('active', 'completed');
        if (stepNum === currentWizardStep) {
            step.classList.add('active');
        } else if (stepNum < currentWizardStep) {
            step.classList.add('completed');
        }
    });

    // Show/hide steps
    document.querySelectorAll('.wizard-step').forEach((step, index) => {
        step.classList.toggle('active', index + 1 === currentWizardStep);
    });

    // Update navigation buttons
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const finishBtn = document.getElementById('finishBtn');

    prevBtn.style.visibility = currentWizardStep === 1 ? 'hidden' : 'visible';

    if (currentWizardStep === totalWizardSteps) {
        nextBtn.style.display = 'none';
        finishBtn.style.display = 'block';
    } else {
        nextBtn.style.display = 'block';
        finishBtn.style.display = 'none';
    }
}

function nextWizardStep() {
    if (currentWizardStep < totalWizardSteps) {
        // Save current step data
        saveStepData(currentWizardStep);
        currentWizardStep++;
        updateWizardStep();
    }
}

function prevWizardStep() {
    if (currentWizardStep > 1) {
        currentWizardStep--;
        updateWizardStep();
    }
}

function saveStepData(step) {
    switch (step) {
        case 1: // Location
            UserConfig.latitude = parseFloat(document.getElementById('inputLat').value) || 40.133;
            UserConfig.longitude = parseFloat(document.getElementById('inputLon').value) || -3.974;
            UserConfig.locationName = document.getElementById('previewLocation').textContent || 'Ubicación desconocida';
            break;
        case 2: // PV Power
            UserConfig.peakPower = parseFloat(document.getElementById('inputPower').value) || 4.0;
            break;
        case 3: // Battery
            UserConfig.hasBattery = document.getElementById('hasBattery').checked;
            UserConfig.batteryCapacity = parseFloat(document.getElementById('inputBattery').value) || 5.0;
            break;
        case 4: // Base consumption
            UserConfig.baseConsumption = parseFloat(document.getElementById('inputBaseConsumption').value) || 1.2;
            break;
        case 5: // Appliances
            const selectedAppliances = [];
            document.querySelectorAll('#appliancesConfig input:checked').forEach(cb => {
                const id = cb.getAttribute('data-id');
                if (id) selectedAppliances.push(id);
            });
            if (selectedAppliances.length > 0 || UserConfig.appliancePreset === 'minimal') {
                UserConfig.appliances = UserConfig.appliancePreset === 'minimal'
                    ? ['lavadora', 'lavavajillas']
                    : selectedAppliances;
            }
            break;
    }
}

async function finishWizard() {
    // Save final step data
    saveStepData(totalWizardSteps);

    // Mark as configured
    UserConfig.isConfigured = true;
    UserConfig.pvgisData = null; // Reset PVGIS data to force new fetch
    UserConfig.pvgisLastFetch = null;

    // Save to localStorage
    saveUserConfig();

    // Apply configuration
    applyUserConfigToSystem();

    // Hide wizard
    hideOnboardingWizard();

    // Fetch PVGIS data
    await initializePVGISData();

    // Update UI
    updateUI();

    console.log('✅ Configuration complete:', UserConfig);
}

function setupWizardEventListeners() {
    // Navigation buttons
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const finishBtn = document.getElementById('finishBtn');

    if (prevBtn) prevBtn.addEventListener('click', prevWizardStep);
    if (nextBtn) nextBtn.addEventListener('click', nextWizardStep);
    if (finishBtn) finishBtn.addEventListener('click', finishWizard);

    // Location search
    const searchBtn = document.getElementById('searchLocationBtn');
    const searchInput = document.getElementById('locationSearch');
    const previewLocation = document.getElementById('previewLocation');

    if (searchBtn) {
        searchBtn.addEventListener('click', async () => {
            const query = searchInput.value.trim();
            if (query) {
                searchBtn.textContent = '...';
                const result = await searchLocation(query);
                searchBtn.textContent = 'Buscar';

                if (result) {
                    document.getElementById('inputLat').value = result.lat.toFixed(3);
                    document.getElementById('inputLon').value = result.lon.toFixed(3);
                    previewLocation.textContent = result.name;
                }
            }
        });
    }

    // Coordinate inputs update preview
    ['inputLat', 'inputLon'].forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            input.addEventListener('change', () => {
                previewLocation.textContent = `Lat: ${document.getElementById('inputLat').value}, Lon: ${document.getElementById('inputLon').value}`;
            });
        }
    });

    // Quick select buttons for power
    document.querySelectorAll('.quick-btn[data-power]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.quick-btn[data-power]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById('inputPower').value = btn.dataset.power;
        });
    });

    // Quick select buttons for battery
    document.querySelectorAll('.quick-btn[data-battery]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.quick-btn[data-battery]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById('inputBattery').value = btn.dataset.battery;
        });
    });

    // Quick select buttons for consumption
    document.querySelectorAll('.quick-btn[data-consumption]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.quick-btn[data-consumption]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById('inputBaseConsumption').value = btn.dataset.consumption;
        });
    });

    // Battery toggle
    const hasBattery = document.getElementById('hasBattery');
    const batteryConfig = document.getElementById('batteryConfig');
    if (hasBattery && batteryConfig) {
        hasBattery.addEventListener('change', () => {
            batteryConfig.style.display = hasBattery.checked ? 'block' : 'none';
        });
    }

    // Appliance preset buttons
    const presetTypical = document.getElementById('presetTypical');
    const presetMinimal = document.getElementById('presetMinimal');
    const presetCustom = document.getElementById('presetCustom');
    const appliancesConfig = document.getElementById('appliancesConfig');

    function setPreset(preset) {
        UserConfig.appliancePreset = preset;
        [presetTypical, presetMinimal, presetCustom].forEach(btn => btn?.classList.remove('active'));

        if (preset === 'typical') {
            presetTypical?.classList.add('active');
            appliancesConfig.style.display = 'none';
        } else if (preset === 'minimal') {
            presetMinimal?.classList.add('active');
            appliancesConfig.style.display = 'none';
        } else {
            presetCustom?.classList.add('active');
            appliancesConfig.style.display = 'block';
        }
    }

    if (presetTypical) presetTypical.addEventListener('click', () => setPreset('typical'));
    if (presetMinimal) presetMinimal.addEventListener('click', () => setPreset('minimal'));
    if (presetCustom) presetCustom.addEventListener('click', () => setPreset('custom'));

    // Edit config button (add to sidebar)
    const editBtn = document.querySelector('.btn-edit-config');
    if (editBtn) {
        editBtn.addEventListener('click', showOnboardingWizard);
    }

    // Close wizard button (quick close without changes)
    const closeWizardBtn = document.getElementById('closeWizardBtn');
    if (closeWizardBtn) {
        closeWizardBtn.addEventListener('click', () => {
            hideOnboardingWizard();
            // Apply existing config if available
            if (UserConfig.isConfigured) {
                applyUserConfigToSystem();
                updateUI();
            }
            console.log('✕ Wizard closed without changes');
        });
    }
}

// ============================================
// STATE MANAGEMENT
// ============================================

const state = {
    date: new Date(),
    hour: 12,
    tempManual: false,
    temperature: 20,
    selectedAppliances: [],
    // Battery state
    batterySOC: 50,              // % - Current state of charge (starts at 50%)
    batteryHistory: []           // Track SOC throughout the day
};

// ============================================
// CALCULATION FUNCTIONS
// ============================================

/**
 * Calculate normalized solar curve factor (0.0 - 1.0) for a given hour
 * Uses Gaussian distribution to model solar intensity throughout the day
 * This represents the shape of the solar curve, not the absolute irradiance
 */
function calcularCurvaSolar(hora, mes) {
    const horasLuz = CONFIG.HORAS_LUZ[mes];

    // Sunrise and sunset hours
    const horaSalida = 12 - horasLuz / 2;
    const horaPuesta = 12 + horasLuz / 2;

    // No production outside daylight hours
    if (hora < horaSalida || hora > horaPuesta) {
        return 0;
    }

    // Gaussian curve centered at solar noon (peak at 13:00 for Spain timezone)
    const centroSolar = 13;
    const desviacion = horasLuz / 4;
    const gaussiana = Math.exp(-0.5 * Math.pow((hora - centroSolar) / desviacion, 2));

    return Math.max(0, Math.min(1, gaussiana));
}

/**
 * Calculate the normalization factor to distribute daily production across hours
 * This ensures daily sum matches PVGIS E_d values
 */
function calcularFactorNormalizacion(mes) {
    let sumaCurva = 0;
    for (let h = 0; h < 24; h++) {
        sumaCurva += calcularCurvaSolar(h, mes);
    }
    return sumaCurva > 0 ? sumaCurva : 1;
}

/**
 * Calculate PV production in kW
 * Uses PVGIS real data when available, falls back to simulation
 * Peak production should reach ~85% of installed capacity (3.4 kW from 4 kWp)
 */
function calcularProduccionFV(hora, mes) {
    // Try to get real PVGIS data first
    const pvgisProduction = getPVGISProduction(mes, hora);
    if (pvgisProduction !== null) {
        return Math.round(pvgisProduction * 100) / 100;
    }

    // Fallback to simulation when PVGIS data not available
    // Get the solar curve factor for this hour (0-1)
    const factorCurva = calcularCurvaSolar(hora, mes);

    // Peak production is ~85% of installed capacity (accounts for real-world losses)
    const produccionPico = CONFIG.POTENCIA_INSTALADA * CONFIG.EFICIENCIA_SISTEMA;

    // Apply seasonal variation based on PVGIS irradiation data
    // Normalize against July (best month) to get seasonal factor
    const irradiacionMes = CONFIG.IRRADIACION_DIARIA_PVGIS[mes];
    const irradiacionMaxima = CONFIG.IRRADIACION_DIARIA_PVGIS[7]; // July = best
    const factorEstacional = irradiacionMes / irradiacionMaxima;

    // Calculate instantaneous power
    const produccion = produccionPico * factorCurva * factorEstacional;

    return Math.round(produccion * 100) / 100;
}

/**
 * Get PVGIS irradiation value for this month (kWh/m²/day)
 */
function getIrradiacionPVGIS(mes) {
    return CONFIG.IRRADIACION_DIARIA_PVGIS[mes];
}

/**
 * Calculate automatic temperature based on month and hour
 * Uses PVGIS temperature data if available for the selected location
 * Falls back to CONFIG default values for Palomeque if no PVGIS data
 */
function calcularTemperatura(mes, hora) {
    // Try to get temperature from PVGIS data for this location first
    if (UserConfig.temperatureData &&
        UserConfig.temperatureData[mes] &&
        typeof UserConfig.temperatureData[mes][hora] === 'number') {
        const pvgisTemp = UserConfig.temperatureData[mes][hora];
        // Validate the temperature is reasonable (-20 to 50°C)
        if (pvgisTemp >= -20 && pvgisTemp <= 50) {
            return pvgisTemp;
        }
    }

    // Fallback to simulated temperature using CONFIG defaults
    const tempMin = CONFIG.TEMP_MIN_MENSUAL[mes];
    const tempMax = CONFIG.TEMP_MAX_MENSUAL[mes];
    const tempMedia = (tempMin + tempMax) / 2;
    const amplitud = tempMax - tempMin;

    // Phase calculation: min at 6:00, max at 15:00
    // Using sinusoidal interpolation
    const horaMinima = 6;
    const horaMaxima = 15;

    let fase;
    if (hora <= horaMinima) {
        // Before minimum (0-6): cooling from midnight
        fase = Math.PI + ((hora + 9) / 15) * Math.PI;
    } else if (hora <= horaMaxima) {
        // Morning to afternoon (6-15): rising to maximum
        fase = ((hora - horaMinima) / (horaMaxima - horaMinima)) * Math.PI;
    } else {
        // Afternoon to night (15-24): falling to minimum
        fase = Math.PI + ((hora - horaMaxima) / (24 - horaMaxima + horaMinima)) * Math.PI;
    }

    // Cosine variation (inverted so max is at horaMaxima)
    const variacion = -amplitud / 2 * Math.cos(fase);
    const temperatura = tempMedia + variacion;

    return Math.round(temperatura * 10) / 10;
}

/**
 * Check if it's a weekend (Saturday or Sunday)
 */
function esFinDeSemana(fecha) {
    const diaSemana = fecha.getDay();
    return diaSemana === 0 || diaSemana === 6; // 0 = Sunday, 6 = Saturday
}

/**
 * Check if it's summer season (continuous use)
 */
function esVerano(mes) {
    return CONFIG.MESES_VERANO.includes(mes);
}

/**
 * Check if house is in active use
 */
function casaEnUso(fecha) {
    const mes = fecha.getMonth() + 1;
    // In summer: always in use. Otherwise: weekends only
    return esVerano(mes) || esFinDeSemana(fecha);
}

/**
 * Calculate base consumption - always 1.2 kW
 */
function calcularConsumoBase(fecha) {
    return CONFIG.CONSUMO_BASE_ACTIVO;
}

/**
 * Get climate status for display (informational only)
 * Climate control is now fully MANUAL via appliance checkboxes
 */
function obtenerEstadoClima(temperatura, fecha) {
    // If house not in use, show standby
    if (!casaEnUso(fecha)) {
        return { tipo: 'standby', texto: 'Solo standby (entre semana)' };
    }

    // Show temperature status but don't auto-add consumption
    if (temperatura > CONFIG.TEMP_AC_THRESHOLD) {
        return { tipo: 'cooling', texto: 'Temperatura alta' };
    } else if (temperatura < CONFIG.TEMP_HEAT_THRESHOLD) {
        return { tipo: 'heating', texto: 'Temperatura baja' };
    }
    return { tipo: 'neutral', texto: 'Clima confortable' };
}

/**
 * Calculate total consumption from selected appliances
 */
function calcularConsumoAparatos(aparatosSeleccionados) {
    return aparatosSeleccionados.reduce((total, id) => {
        const aparato = CONFIG.APARATOS[id];
        return total + (aparato ? aparato.power : 0);
    }, 0);
}

/**
 * Calculate energy balance with battery
 * Priority: Solar > Battery > Grid
 * @param {number} produccion - Solar production in kW
 * @param {number} consumo - Total consumption in kW
 * @param {number} batterySOC - Current battery state of charge (%)
 * @returns {object} Balance result with battery info
 */
function calcularBalanceConBateria(produccion, consumo, batterySOC) {
    const capacidadBateria = CONFIG.BATERIA_CAPACIDAD; // 5 kWh
    const potenciaMaxBateria = CONFIG.BATERIA_POTENCIA_MAX; // 2.5 kW
    const eficiencia = CONFIG.BATERIA_EFICIENCIA;
    const socMin = CONFIG.BATERIA_SOC_MIN;
    const socMax = CONFIG.BATERIA_SOC_MAX;

    // Energy available in battery (kWh)
    const energiaDisponibleBateria = (batterySOC - socMin) / 100 * capacidadBateria;
    // Room for charging (kWh)
    const espacioParaCargar = (socMax - batterySOC) / 100 * capacidadBateria;

    let resultado = {
        balance: Math.round((produccion - consumo) * 100) / 100,
        energiaSolar: 0,
        energiaBateria: 0,
        energiaRed: 0,
        vertido: 0,
        cargaBateria: 0,
        descargaBateria: 0,
        nuevoSOC: batterySOC,
        estadoBateria: 'idle', // 'charging', 'discharging', 'idle'
        estado: 'equilibrium',
        autosuficiencia: 0,
        usandoBateria: false
    };

    const balanceNeto = produccion - consumo;

    if (balanceNeto >= 0) {
        // SURPLUS: Solar covers all consumption
        resultado.energiaSolar = consumo;
        const excedente = balanceNeto;

        if (excedente > 0.01 && espacioParaCargar > 0.01) {
            // Charge battery with excess (limited by max power and available space)
            const cargaPosible = Math.min(
                excedente,
                potenciaMaxBateria,
                espacioParaCargar
            );
            resultado.cargaBateria = Math.round(cargaPosible * 100) / 100;
            resultado.nuevoSOC = Math.min(socMax,
                batterySOC + (cargaPosible * eficiencia / capacidadBateria * 100));
            resultado.estadoBateria = 'charging';
            resultado.vertido = Math.round((excedente - cargaPosible) * 100) / 100;
        } else {
            resultado.vertido = Math.round(excedente * 100) / 100;
        }

        resultado.estado = excedente > 0.1 ? 'surplus' : 'equilibrium';

    } else {
        // DEFICIT: Need more energy than solar provides
        const deficit = Math.abs(balanceNeto);
        resultado.energiaSolar = produccion;
        let deficitRestante = deficit;

        // 1. Try to cover with battery first (priority 2)
        if (energiaDisponibleBateria > 0.01 && deficitRestante > 0.01) {
            const descargaPosible = Math.min(
                deficitRestante,
                potenciaMaxBateria,
                energiaDisponibleBateria
            );
            resultado.descargaBateria = Math.round(descargaPosible * 100) / 100;
            resultado.energiaBateria = resultado.descargaBateria;
            resultado.nuevoSOC = Math.max(socMin,
                batterySOC - (descargaPosible / eficiencia / capacidadBateria * 100));
            resultado.estadoBateria = 'discharging';
            resultado.usandoBateria = true;
            deficitRestante -= descargaPosible;
        }

        // 2. Cover remaining deficit from grid (priority 3)
        if (deficitRestante > 0.01) {
            resultado.energiaRed = Math.round(deficitRestante * 100) / 100;
            resultado.estado = 'deficit';
        } else {
            resultado.estado = resultado.energiaSolar > 0 ? 'equilibrium' : 'deficit';
        }
    }

    // Calculate self-sufficiency (solar + battery vs total consumption)
    const energiaPropia = resultado.energiaSolar + resultado.energiaBateria;
    if (consumo > 0) {
        resultado.autosuficiencia = Math.round((energiaPropia / consumo) * 100);
    } else {
        resultado.autosuficiencia = 100;
    }

    return resultado;
}

/**
 * Calculate nighttime consumption estimate (hours without sun)
 * @param {Date} fecha - Current date
 * @param {array} aparatosSeleccionados - Selected appliances
 * @returns {object} Night consumption data
 */
function calcularConsumoNocturno(fecha, aparatosSeleccionados) {
    const mes = fecha.getMonth() + 1;
    const horasLuz = CONFIG.HORAS_LUZ[mes];
    const horaAmanecer = 12 - horasLuz / 2;
    const horaAtardecer = 12 + horasLuz / 2;

    // Night hours: from sunset to sunrise next day
    const horasNoche = 24 - horasLuz;

    // Base consumption during night
    const consumoBase = CONFIG.CONSUMO_BASE_ACTIVO;

    // Total night consumption estimate (assuming only base consumption at night)
    const consumoNocheTotal = consumoBase * horasNoche;

    return {
        horasNoche: Math.round(horasNoche * 10) / 10,
        consumoNocheTotal: Math.round(consumoNocheTotal * 100) / 100,
        horaAmanecer: Math.round(horaAmanecer * 10) / 10,
        horaAtardecer: Math.round(horaAtardecer * 10) / 10
    };
}

/**
 * Check if battery can cover nighttime consumption
 * @param {number} batterySOC - Current SOC
 * @param {number} consumoNoche - Expected night consumption in kWh
 * @returns {object} Coverage analysis
 */
function calcularCoberturaNoturna(batterySOC, consumoNoche) {
    const capacidad = CONFIG.BATERIA_CAPACIDAD;
    const socMin = CONFIG.BATERIA_SOC_MIN;
    const eficiencia = CONFIG.BATERIA_EFICIENCIA;

    // Usable energy from battery
    const energiaDisponible = ((batterySOC - socMin) / 100) * capacidad * eficiencia;

    // Coverage percentage
    const porcentajeCobertura = consumoNoche > 0
        ? Math.min(100, Math.round((energiaDisponible / consumoNoche) * 100))
        : 100;

    // Can it fully cover the night?
    const cubreNoche = energiaDisponible >= consumoNoche;

    // Hours it can cover
    const consumoHora = consumoNoche > 0 ? consumoNoche / 12 : CONFIG.CONSUMO_BASE_ACTIVO; // Approx 12 night hours
    const horasCubiertas = consumoHora > 0 ? Math.min(12, energiaDisponible / consumoHora) : 12;

    return {
        energiaDisponible: Math.round(energiaDisponible * 100) / 100,
        porcentajeCobertura,
        cubreNoche,
        horasCubiertas: Math.round(horasCubiertas * 10) / 10
    };
}

/**
 * Legacy balance function (wrapper for compatibility)
 */
function calcularBalance(produccion, consumo) {
    return calcularBalanceConBateria(produccion, consumo, state.batterySOC);
}

/**
 * Calculate economic impact per hour
 */
function calcularImpactoEconomico(energiaSolar, energiaRed, vertido) {
    const ahorro = energiaSolar * CONFIG.PRECIO_COMPRA;       // Saved by not buying
    const ingreso = vertido * CONFIG.PRECIO_VENTA;            // Earned by selling
    const coste = energiaRed * CONFIG.PRECIO_COMPRA;          // Cost of grid import
    const balanceEuro = ahorro + ingreso - coste;

    return {
        ahorro: Math.round(ahorro * 1000) / 1000,
        ingreso: Math.round(ingreso * 1000) / 1000,
        coste: Math.round(coste * 1000) / 1000,
        balance: Math.round(balanceEuro * 1000) / 1000
    };
}

/**
 * Generate 24-hour data for the chart
 * Note: Climate is MANUAL - only base consumption + selected appliances
 */
function generarDatosDia(fecha, tempManual, temperaturaManual, aparatosSeleccionados) {
    const mes = fecha.getMonth() + 1;
    const datos = {
        horas: [],
        produccion: [],
        consumo: [],
        temperaturas: []
    };

    for (let hora = 0; hora < 24; hora++) {
        const temperatura = tempManual ? temperaturaManual : calcularTemperatura(mes, hora);
        const produccion = calcularProduccionFV(hora, mes);
        const consumoBase = calcularConsumoBase(fecha);
        // Climate is now MANUAL - no automatic consumption
        const consumoAparatos = calcularConsumoAparatos(aparatosSeleccionados);
        const consumoTotal = consumoBase + consumoAparatos;

        datos.horas.push(hora);
        datos.produccion.push(produccion);
        datos.consumo.push(Math.round(consumoTotal * 100) / 100);
        datos.temperaturas.push(temperatura);
    }

    return datos;
}

/**
 * Generate appliance recommendations
 */
function generarRecomendaciones(balanceActual, aparatosDisponibles) {
    const recomendaciones = [];

    for (const [id, aparato] of Object.entries(CONFIG.APARATOS)) {
        if (aparatosDisponibles.includes(id)) continue; // Already selected

        const nuevoBalance = balanceActual - aparato.power;

        recomendaciones.push({
            id,
            nombre: aparato.name,
            potencia: aparato.power,
            nuevoBalance: Math.round(nuevoBalance * 100) / 100,
            puedeEncender: nuevoBalance >= 0,
            costeHora: nuevoBalance < 0 ? Math.abs(nuevoBalance) * CONFIG.PRECIO_COMPRA : 0
        });
    }

    return recomendaciones.sort((a, b) => a.potencia - b.potencia);
}

// ============================================
// CHART SETUP
// ============================================

let energyChart = null;

function initializeChart() {
    const ctx = document.getElementById('energyChart').getContext('2d');

    // Create gradients
    const productionGradient = ctx.createLinearGradient(0, 0, 0, 300);
    productionGradient.addColorStop(0, 'rgba(255, 149, 0, 0.6)');
    productionGradient.addColorStop(1, 'rgba(255, 149, 0, 0.05)');

    const consumptionGradient = ctx.createLinearGradient(0, 0, 0, 300);
    consumptionGradient.addColorStop(0, 'rgba(65, 105, 225, 0.6)');
    consumptionGradient.addColorStop(1, 'rgba(65, 105, 225, 0.05)');

    energyChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: Array.from({ length: 24 }, (_, i) => `${i}:00`),
            datasets: [
                {
                    label: 'Producción FV',
                    data: Array(24).fill(0),
                    borderColor: '#ff9500',
                    backgroundColor: productionGradient,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 6,
                    pointHoverBackgroundColor: '#ff9500'
                },
                {
                    label: 'Consumo',
                    data: Array(24).fill(0),
                    borderColor: '#4169e1',
                    backgroundColor: consumptionGradient,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 6,
                    pointHoverBackgroundColor: '#4169e1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(20, 20, 30, 0.9)',
                    titleColor: '#fff',
                    bodyColor: '#a0a0b0',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: true,
                    callbacks: {
                        label: function (context) {
                            return `${context.dataset.label}: ${context.parsed.y.toFixed(2)} kW`;
                        }
                    }
                },
                annotation: {
                    annotations: {
                        currentHour: {
                            type: 'line',
                            xMin: 12,
                            xMax: 12,
                            borderColor: 'rgba(220, 53, 69, 0.8)',
                            borderWidth: 2,
                            borderDash: [5, 5],
                            label: {
                                display: true,
                                content: 'Hora actual',
                                position: 'start',
                                backgroundColor: 'rgba(220, 53, 69, 0.8)',
                                color: '#fff',
                                font: { size: 11 }
                            }
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    },
                    ticks: {
                        color: '#606070',
                        maxTicksLimit: 12
                    }
                },
                y: {
                    beginAtZero: true,
                    max: 5,
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    },
                    ticks: {
                        color: '#606070',
                        callback: (value) => `${value} kW`
                    }
                }
            }
        }
    });
}

function updateChart(datos, horaActual) {
    if (!energyChart) return;

    energyChart.data.datasets[0].data = datos.produccion;
    energyChart.data.datasets[1].data = datos.consumo;

    // Update current hour annotation
    energyChart.options.plugins.annotation.annotations.currentHour.xMin = horaActual;
    energyChart.options.plugins.annotation.annotations.currentHour.xMax = horaActual;

    // Adjust Y axis max based on data
    const maxValue = Math.max(...datos.produccion, ...datos.consumo);
    energyChart.options.scales.y.max = Math.ceil(maxValue + 1);

    energyChart.update('none');
}

// ============================================
// UI UPDATE FUNCTIONS
// ============================================

function updateUI() {
    const mes = state.date.getMonth() + 1;
    const hora = state.hour;

    // Calculate temperature
    const temperatura = state.tempManual
        ? state.temperature
        : calcularTemperatura(mes, hora);

    // Calculate production
    const produccion = calcularProduccionFV(hora, mes);

    // Calculate consumption (climate is MANUAL - only base + appliances)
    const consumoBase = calcularConsumoBase(state.date);
    const consumoAparatos = calcularConsumoAparatos(state.selectedAppliances);
    const consumoTotal = consumoBase + consumoAparatos;

    // Get climate status for display only (informational)
    const estadoClima = obtenerEstadoClima(temperatura, state.date);

    // Calculate balance WITH BATTERY (priority: solar > battery > grid)
    const balance = calcularBalanceConBateria(produccion, consumoTotal, state.batterySOC);

    // Update battery SOC based on the hour's balance
    state.batterySOC = balance.nuevoSOC;

    // Calculate night consumption and coverage
    const consumoNocturno = calcularConsumoNocturno(state.date, state.selectedAppliances);
    const coberturaNoturna = calcularCoberturaNoturna(state.batterySOC, consumoNocturno.consumoNocheTotal);

    // Calculate economics
    const economico = calcularImpactoEconomico(
        balance.energiaSolar + balance.energiaBateria,
        balance.energiaRed,
        balance.vertido
    );

    // Generate 24h data
    const datos24h = generarDatosDia(
        state.date,
        state.tempManual,
        state.temperature,
        state.selectedAppliances
    );

    // Update context bar with climate status (informational)
    updateContextBar(temperatura, estadoClima, casaEnUso(state.date));

    // Update metrics (consumoClima is 0 since it's manual now)
    updateMetrics(produccion, consumoTotal, consumoBase, 0, consumoAparatos, balance, state.selectedAppliances);

    // Update battery status panel
    updateBatteryStatus(balance, coberturaNoturna, consumoNocturno);

    // Update chart
    updateChart(datos24h, hora);

    // Update chart stats
    updateChartStats(datos24h);

    // Update decision panel
    updateDecisionPanel(balance.balance, state.selectedAppliances);

    // Update economics
    updateEconomics(economico);

    // Update system info panel (location name, peak power, etc.)
    updateSystemInfoPanel();
}

function updateContextBar(temperatura, estadoClima, casaActiva) {
    // Date
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('contextDate').textContent =
        state.date.toLocaleDateString('es-ES', options);

    // Time
    document.getElementById('contextTime').textContent =
        `${state.hour.toString().padStart(2, '0')}:00`;

    // Temperature
    document.getElementById('contextTemp').textContent = `${temperatura}°C`;
    document.getElementById('currentTemp').textContent = temperatura;
}

function updateMetrics(produccion, consumo, consumoBase, consumoClima, consumoAparatos, balance, aparatosSeleccionados) {
    // Production
    document.getElementById('productionValue').textContent = produccion.toFixed(2);
    const productionPercent = Math.round((produccion / CONFIG.POTENCIA_INSTALADA) * 100);
    document.getElementById('productionPercent').textContent = productionPercent;
    document.getElementById('productionProgress').style.width = `${productionPercent}%`;

    // Consumption
    document.getElementById('consumptionValue').textContent = consumo.toFixed(2);
    document.getElementById('consumptionBase').textContent = consumoBase.toFixed(2);

    // Generate detailed consumption breakdown
    const detailsContainer = document.getElementById('consumptionDetails');
    let detailsHTML = '';

    // Show each active appliance
    if (aparatosSeleccionados && aparatosSeleccionados.length > 0) {
        const iconMap = {
            'ac1': '❄️', 'ac2': '❄️', 'ac3': '❄️', 'ac4': '❄️',
            'lavadora': '🧺', 'lavavajillas': '🍽️', 'horno': '🔥',
            'plancha': '👕', 'microondas': '📡', 'secador': '💨'
        };

        aparatosSeleccionados.forEach(id => {
            const aparato = CONFIG.APARATOS[id];
            if (aparato) {
                const icon = iconMap[id] || '🔌';
                detailsHTML += `
                    <div class="consumption-detail-item">
                        <span class="detail-name">${icon} ${aparato.name}</span>
                        <span class="detail-power">${aparato.power.toFixed(1)} kW</span>
                    </div>
                `;
            }
        });
    } else {
        detailsHTML = '<div class="consumption-detail-item"><span class="detail-name">Sin aparatos activos</span><span class="detail-power">0.0 kW</span></div>';
    }

    detailsContainer.innerHTML = detailsHTML;

    // Balance
    const balanceCard = document.getElementById('balanceCard');
    const balanceSign = document.getElementById('balanceSign');
    const balanceValue = document.getElementById('balanceValue');
    const balanceStatus = document.getElementById('balanceStatus');
    const balanceEconomic = document.getElementById('balanceEconomic');

    balanceCard.className = 'metric-card balance ' + balance.estado;
    balanceSign.textContent = balance.balance >= 0 ? '+' : '';
    balanceValue.textContent = balance.balance.toFixed(2);

    let statusBadge = '';
    let economicHTML = '';

    if (balance.estado === 'surplus') {
        statusBadge = '<span class="status-badge surplus">EXCEDENTE</span>';
        // Selling excess to grid
        const kWExceso = balance.vertido;
        const ingresoVenta = kWExceso * CONFIG.PRECIO_VENTA;
        economicHTML = `
            <div class="economic-calc income">
                <span class="calc-formula">📤 ${kWExceso.toFixed(2)} kW × ${CONFIG.PRECIO_VENTA.toFixed(2)}€</span>
                <span class="calc-result">+${ingresoVenta.toFixed(3)}€</span>
            </div>
        `;
    } else if (balance.estado === 'deficit') {
        statusBadge = '<span class="status-badge deficit">DÉFICIT</span>';
        // Buying from grid
        const kWCompra = balance.energiaRed;
        const costeCompra = kWCompra * CONFIG.PRECIO_COMPRA;
        economicHTML = `
            <div class="economic-calc cost">
                <span class="calc-formula">📥 ${kWCompra.toFixed(2)} kW × ${CONFIG.PRECIO_COMPRA.toFixed(2)}€</span>
                <span class="calc-result">-${costeCompra.toFixed(3)}€</span>
            </div>
        `;
    } else {
        statusBadge = '<span class="status-badge equilibrium">EQUILIBRADO</span>';
        economicHTML = '<div class="economic-calc"><span class="calc-formula">⚖️ Sin coste ni ingreso</span><span class="calc-result">0.00€</span></div>';
    }

    balanceStatus.innerHTML = statusBadge;
    balanceEconomic.innerHTML = economicHTML;

    // Self-sufficiency (now includes battery)
    document.getElementById('sufficiencyValue').textContent = balance.autosuficiencia;
    document.getElementById('solarEnergy').textContent = balance.energiaSolar.toFixed(2);
    document.getElementById('batteryEnergy').textContent = (balance.energiaBateria || 0).toFixed(2);
    document.getElementById('gridEnergy').textContent = balance.energiaRed.toFixed(2);
}

/**
 * Update battery status panel
 */
function updateBatteryStatus(balance, coberturaNoturna, consumoNocturno) {
    // Battery SOC
    const socValue = document.getElementById('batterySOC');
    const socProgress = document.getElementById('batteryProgress');
    const socKwh = document.getElementById('batteryKwh');

    if (socValue) {
        const soc = Math.round(balance.nuevoSOC);
        socValue.textContent = soc;
        socProgress.style.width = `${soc}%`;

        // Calculate kWh available
        const kwhDisponible = ((soc - CONFIG.BATERIA_SOC_MIN) / 100) * CONFIG.BATERIA_CAPACIDAD;
        socKwh.textContent = Math.max(0, kwhDisponible).toFixed(2);

        // Update progress bar color based on SOC level
        if (soc <= 20) {
            socProgress.className = 'progress-fill battery-low';
        } else if (soc <= 50) {
            socProgress.className = 'progress-fill battery-medium';
        } else {
            socProgress.className = 'progress-fill battery-high';
        }
    }

    // Battery status icon and text
    const statusIcon = document.getElementById('batteryStatusIcon');
    const statusText = document.getElementById('batteryStatusText');
    const statusBadge = document.getElementById('batteryStatusBadge');

    if (statusIcon && statusText) {
        if (balance.estadoBateria === 'charging') {
            statusIcon.textContent = '⚡';
            statusText.textContent = `Cargando: +${balance.cargaBateria.toFixed(2)} kW`;
            statusBadge.className = 'status-badge charging';
            statusBadge.textContent = 'CARGANDO';
        } else if (balance.estadoBateria === 'discharging') {
            statusIcon.textContent = '🔋';
            statusText.textContent = `Descargando: -${balance.descargaBateria.toFixed(2)} kW`;
            statusBadge.className = 'status-badge discharging';
            statusBadge.textContent = 'DESCARGANDO';
        } else {
            statusIcon.textContent = '💤';
            statusText.textContent = 'En espera';
            statusBadge.className = 'status-badge idle';
            statusBadge.textContent = 'EN ESPERA';
        }
    }

    // Battery usage indicator
    const usageIndicator = document.getElementById('batteryUsing');
    if (usageIndicator) {
        if (balance.usandoBateria) {
            usageIndicator.innerHTML = '<span class="usage-active">✅ Cubriendo consumo</span>';
        } else if (balance.estadoBateria === 'charging') {
            usageIndicator.innerHTML = '<span class="usage-charging">⚡ Almacenando excedente</span>';
        } else {
            usageIndicator.innerHTML = '<span class="usage-idle">⏸️ Sin actividad</span>';
        }
    }

    // Night coverage
    const nightCoverage = document.getElementById('nightCoverage');
    const nightHours = document.getElementById('nightHours');
    const nightConsumption = document.getElementById('nightConsumption');

    if (nightCoverage) {
        const cobertura = coberturaNoturna.porcentajeCobertura;
        nightCoverage.textContent = `${cobertura}%`;
        nightHours.textContent = `${coberturaNoturna.horasCubiertas}h de ${consumoNocturno.horasNoche}h`;
        nightConsumption.textContent = `${consumoNocturno.consumoNocheTotal} kWh`;

        // Update night coverage indicator
        const nightIndicator = document.getElementById('nightCoverageIndicator');
        if (nightIndicator) {
            if (coberturaNoturna.cubreNoche) {
                nightIndicator.className = 'night-indicator covers';
                nightIndicator.innerHTML = '<span>✅</span> Cubre toda la noche';
            } else if (cobertura >= 50) {
                nightIndicator.className = 'night-indicator partial';
                nightIndicator.innerHTML = '<span>⚠️</span> Cobertura parcial';
            } else {
                nightIndicator.className = 'night-indicator insufficient';
                nightIndicator.innerHTML = '<span>❌</span> Cobertura insuficiente';
            }
        }
    }
}

function updateChartStats(datos24h) {
    // Calculate daily totals
    const produccionDia = datos24h.produccion.reduce((a, b) => a + b, 0);
    const consumoDia = datos24h.consumo.reduce((a, b) => a + b, 0);
    const balanceDia = produccionDia - consumoDia;

    // Calculate daily self-sufficiency
    let autoconsumo = 0;
    for (let i = 0; i < 24; i++) {
        autoconsumo += Math.min(datos24h.produccion[i], datos24h.consumo[i]);
    }
    const autosuficienciaDia = consumoDia > 0
        ? Math.round((autoconsumo / consumoDia) * 100)
        : 100;

    document.getElementById('dailyProduction').textContent = `${produccionDia.toFixed(1)} kWh`;
    document.getElementById('dailyConsumption').textContent = `${consumoDia.toFixed(1)} kWh`;
    document.getElementById('dailyBalance').textContent =
        `${balanceDia >= 0 ? '+' : ''}${balanceDia.toFixed(1)} kWh`;
    document.getElementById('dailySufficiency').textContent = `${autosuficienciaDia}%`;
}

function updateDecisionPanel(balanceActual, aparatosSeleccionados) {
    const statusDiv = document.getElementById('decisionStatus');
    const titleEl = document.getElementById('decisionTitle');
    const messageEl = document.getElementById('decisionMessage');
    const recsDiv = document.getElementById('decisionRecommendations');

    if (balanceActual > 0.1) {
        statusDiv.className = 'decision-status surplus';
        document.querySelector('.decision-icon').textContent = '✅';
        titleEl.textContent = `Excedente disponible: ${balanceActual.toFixed(2)} kW`;
        messageEl.textContent = 'Puedes encender más aparatos sin consumir de la red.';
    } else if (balanceActual < -0.1) {
        statusDiv.className = 'decision-status deficit';
        document.querySelector('.decision-icon').textContent = '⚠️';
        titleEl.textContent = `Consumiendo de red: ${Math.abs(balanceActual).toFixed(2)} kW`;
        messageEl.textContent = 'Considera apagar aparatos o esperar a mayor producción solar.';
    } else {
        statusDiv.className = 'decision-status surplus';
        document.querySelector('.decision-icon').textContent = '⚡';
        titleEl.textContent = 'Sistema equilibrado';
        messageEl.textContent = 'Producción y consumo están balanceados.';
    }

    // Generate recommendations
    const recomendaciones = generarRecomendaciones(balanceActual, aparatosSeleccionados);

    recsDiv.innerHTML = recomendaciones.map(rec => {
        const icon = rec.puedeEncender ? '✅' : '⚠️';
        const clase = rec.puedeEncender ? 'can-activate' : 'warning';
        const resultado = rec.puedeEncender
            ? `Quedan ${rec.nuevoBalance.toFixed(2)} kW de margen`
            : `Consumo red: ${Math.abs(rec.nuevoBalance).toFixed(2)} kW (${rec.costeHora.toFixed(3)} €/h)`;

        return `
            <div class="recommendation-item ${clase}">
                <span class="recommendation-icon">${icon}</span>
                <div class="recommendation-content">
                    <div class="recommendation-name">${rec.nombre} (${rec.potencia} kW)</div>
                    <div class="recommendation-result">${resultado}</div>
                </div>
            </div>
        `;
    }).join('');
}

function updateEconomics(economico) {
    document.getElementById('savingsValue').textContent = `+${economico.ahorro.toFixed(3)} €`;
    document.getElementById('incomeValue').textContent = `+${economico.ingreso.toFixed(3)} €`;
    document.getElementById('costValue').textContent = `-${economico.coste.toFixed(3)} €`;

    const balanceTotal = economico.balance;
    document.getElementById('totalValue').textContent =
        `${balanceTotal >= 0 ? '+' : ''}${balanceTotal.toFixed(3)} €`;

    // Projections (simplified: assume this hour represents the whole day/year)
    const proyeccionDia = balanceTotal * 8; // ~8 sun hours average
    const proyeccionAnual = proyeccionDia * 300; // ~300 sunny days

    document.getElementById('dailyProjection').textContent =
        `${proyeccionDia >= 0 ? '+' : ''}${proyeccionDia.toFixed(2)} €`;
    document.getElementById('yearlyProjection').textContent =
        `${proyeccionAnual >= 0 ? '+' : ''}${proyeccionAnual.toFixed(0)} €`;
}

// ============================================
// EVENT HANDLERS
// ============================================

function setupEventListeners() {
    // Date input
    const dateInput = document.getElementById('dateInput');
    dateInput.value = state.date.toISOString().split('T')[0];
    dateInput.addEventListener('change', (e) => {
        state.date = new Date(e.target.value);
        updateUI();
    });

    // Hour slider
    const hourSlider = document.getElementById('hourSlider');
    const hourValue = document.getElementById('hourValue');
    hourSlider.addEventListener('input', (e) => {
        state.hour = parseInt(e.target.value);
        hourValue.textContent = `${state.hour.toString().padStart(2, '0')}:00`;
        updateUI();
    });

    // Temperature manual toggle
    const tempManual = document.getElementById('tempManual');
    const tempSliderContainer = document.getElementById('tempSliderContainer');
    const tempAutoDisplay = document.getElementById('tempAutoDisplay');

    tempManual.addEventListener('change', (e) => {
        state.tempManual = e.target.checked;
        tempSliderContainer.style.display = state.tempManual ? 'block' : 'none';
        tempAutoDisplay.style.display = state.tempManual ? 'none' : 'flex';
        updateUI();
    });

    // Temperature slider
    const tempSlider = document.getElementById('tempSlider');
    const tempValue = document.getElementById('tempValue');
    tempSlider.addEventListener('input', (e) => {
        state.temperature = parseInt(e.target.value);
        tempValue.textContent = state.temperature;
        updateUI();
    });

    // Appliances checkboxes
    const applianceCheckboxes = document.querySelectorAll('#appliancesList input[type="checkbox"]');
    applianceCheckboxes.forEach(checkbox => {
        checkbox.addEventListener('change', () => {
            state.selectedAppliances = Array.from(applianceCheckboxes)
                .filter(cb => cb.checked)
                .map(cb => cb.value);
            updateUI();
        });
    });
}

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', async () => {
    // Load saved configuration
    const hasConfig = loadUserConfig();

    // Initialize date to today
    state.date = new Date();

    // Set current time (clamped to hour)
    state.hour = new Date().getHours();
    document.getElementById('hourSlider').value = state.hour;
    document.getElementById('hourValue').textContent =
        `${state.hour.toString().padStart(2, '0')}:00`;

    // Initialize chart
    initializeChart();

    // Setup event listeners (dashboard + wizard)
    setupEventListeners();
    setupWizardEventListeners();

    // Always show configuration wizard on page load
    showOnboardingWizard();
    console.log('👋 Showing configuration wizard');

    if (hasConfig && UserConfig.isConfigured) {
        // Returning user - hide wizard and apply config
        hideOnboardingWizard();
        applyUserConfigToSystem();

        // Initialize PVGIS data in background
        initializePVGISData().then(() => {
            updateUI();
            console.log('📊 PVGIS data ready');
        });
    }

    // Initial UI update
    updateUI();

    console.log('🌞 Solar Monitor HEMS initialized');
});
