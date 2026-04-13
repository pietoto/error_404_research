// --- объявление глобальных переменных ---

// текущая открытая страница (main, movie-detail, formal, creative)
let curPage = 'main';

// начальное количество билетов
let curTicketCount = 1;

// тип ошибки, который показывается (formal, creative)
let curErrorType = 'formal';

// цена одного билета по умолчанию
let curMoviePrice = 500;

// небольшая база данных фильмов: описание + цена
const moviesData = 
{
    'Назад в будущее': {
        desc: 'Легендарная история о путешествии во времени, которая полюбилась многим',
        price: 450
    },
    'Титаник': {
        desc: 'Роза и Джек снова отправляются в своё первое и последнее совместное путешествие. Что может пойти не так?',
        price: 500
    },
    'Люди в чёрном': {
        desc: 'Неофициальное правительственное агентство, которое уже много лет контролирует инопланетян. Лучший фильм для параноиков',
        price: 600
    }
};


// --- переменные для калибровки и сбора данных ---
let userBaseline = {neutral: 0, smile: 0, threshold: 0};

let pointsClicked = 0;

// массив для записи эмоций и времени
let sessionData = [];

// массив точек взгляда (x, y, value)
let heatMapData = [];

// флаг, идёт ли сбор тепловой карты
let isCollectingHeatmap = false;

// время начала показа ошибки (в миллисекундах)
let errorStartTime = null;

// последняя распознанная эмоция (для сохраненения при уходе)
let lastEmotion = '';

// --- логика переключения страниц ---
function showPage(id)
{
    // уход со страницы ошибок, переход на главную и тепловая карта активна
    if ((curPage === 'creative' || curPage === 'formal') && id == 'main' && isCollectingHeatmap)
    {
        // отключаем активность карты
        isCollectingHeatmap = false;

        if (errorStartTime !== null)
        {
            const durationSeconds = Math.round((Date.now() - errorStartTime) / 1000);
            if (lastEmotion)
            {
                const durationEntry = {
                    timestamp: getTimestampWithMillis(),
                    page: curPage,
                    detected_emotion: lastEmotion,
                    duration_seconds: durationSeconds

                };
                sessionData.push(durationEntry);
            }
            errorStartTime = null;
        }

        // если собралось больше 10 точек
        if (heatMapData.length > 10)
        {
            if (confirm("Сохранить тепловую карту вашего взгляда на ошибку в формате PNG?"))
            {
                generateHeatmapImage();
            }
        }

        if (sessionData.length > 0)
        {
            if (confirm("Сохранить данные эксперимента (JSON)?"))
            {
                downloadStats();
            }
            // очищаем json-файл
            sessionData = [];

        }
    }

    // запоминаем id текущей страницы
    curPage = id;

    // скрываем все возможные контейнеры
    document.querySelectorAll('.container, .error-container').forEach(el => el.classList.add('hidden'));


    // формируем id элемента, который необходимо отобразить
    const targetId = (id == 'movie-detail') ? 'movie-detail-page' : id + '-page';
    const target = document.getElementById(targetId);
    if (target)
    {
        target.classList.remove('hidden');

        // если страница - ошибочная
        if (id === 'creative' || id === 'formal')
        {
            // включаем флаг сбора точек для тепловой карты
            isCollectingHeatmap = true;
            // очищаем массив
            heatMapData = []

            // запоминаем время 
            errorStartTime = Date.now();

            // через полторы секунды делаем замер эмоций
            setTimeout(() => analyzeEmotion(id), 1500);
        }
    }
}

// --- логика кинотеатра (выбор фильма, билеты, оплата билетов) ---
function openMovie(title, errorType)
{
    const movie = moviesData[title];
    if (!movie) return; // если фильм не найден, то ничего не делаем


    // заполняем заголовок и описание на странице с детальной информацией
    document.getElementById('selected-movie-title').innerText = title;
    document.getElementById('selected-movie-desc').innerText = movie.desc;

    // сбрасываем количество билетов до 1 штуки
    curTicketCount = 1;

    // записываем тип ошибки для этого фильма (formal / creative)
    curErrorType = errorType;

    // запоминаем цену билета
    curMoviePrice = movie.price;

    // обновляем интерфейс счётчика и итоговой цены
    updateTicketUI();

    // нажатие на кнопку покупки, переход на страницу ошибки
    document.getElementById('pay-button').onclick = function()
    {
        showPage(curErrorType);
    };

    // показываем страницу деталей фильма
    showPage('movie-detail');
}

// изменение количества билетов (+1 или -1)
function changeTickets(delta)
{
    curTicketCount += delta;
    if (curTicketCount < 1) curTicketCount = 1; // минимум 1 билет
    updateTicketUI();
}

// обновление отображения количества билетов и итоговой цены
function updateTicketUI()
{
    // обновляем отображаемое количество билетов
    document.getElementById('ticket-count').innerText = curTicketCount;

    // обновление итоговой цены
    document.getElementById('total-price').innerText = curTicketCount * curMoviePrice;
}

// --- инициализация webgazer ---
window.onload = async function()
{
    // запускаем webgazer и подписываемся на события взгляда
    await webgazer.setGazeListener((data, timestamp) =>
    {
        // если идёт запись точек для тепловой карты, то добавляем точку в массив
        if (data && isCollectingHeatmap)
        {
            heatMapData.push(
                {
                    x: Math.round(data.x),
                    y: Math.round(data.y),
                    value: 1 // интенсивность для теплокарты
                }
            );
        }
    }).begin();

    // настройки webgazer (показывание видео, точек предсказания, фильтра)
    webgazer.showVideoPreview(true).showPredictionPoints(true).applyKalmanFilter(true);

    // делаем основной контент полупрозрачным до момента окончания колибровки

    const mainContent = document.getElementById('main-content');
    if (mainContent) mainContent.style.opacity = "0.1";
}

// --- калибровка взгляда по красным точкам) ---
document.querySelectorAll('.calib-point').forEach(pt => {
    pt.addEventListener('click', function(){
        this.style.background = "#2ecc71"; // меняем цвет кнопки на зелёный
        this.style.pointerEvents = "none"; // точка становится некликабельной
        pointsClicked++;
        
        // были нажаты все 5 точек 
        if (pointsClicked === 5)
        {
            document.getElementById('calib-instr').innerText = "Глаза настроены! Давайте откалибруем вашу мимику.";
            document.getElementById('start-emo-calib').classList.remove('hidden');
        }
    });
});

// --- калибровка эмоций ---
async function startEmotionCalib()
{
    const instr = document.getElementById('calib-instr');
    document.getElementById('start-emo-calib').classList.add('hidden');

    // нейтральное лицо
    instr.innerText = "Замрите... Сделайте спокойное лицо (3 секунды)";
    await new Promise(r => setTimeout(r, 3000));
    userBaseline.neutral = getMouthHeight();

    // улыбка
    instr.innerText = "Теперь широко улыбнитесь (3 секунды)!";
    await new Promise(r => setTimeout(r, 3000));
    userBaseline.smile = getMouthHeight();

    // порог улыбки = (нейтральная + улыбка) / 1.7 
    userBaseline.threshold = (userBaseline.neutral + userBaseline.smile) / 1.7;

    instr.innerText = "Настройка завершена!";
    setTimeout(() => 
    {
        // скрываем интерфейс и делаем основное окно видимым
        document.getElementById('calibration-overlay').style.display = "none";
        document.getElementById('main-content').style.opacity = "1";
        showPage('main');
    }, 2000);

}

// возвращаем высоту рта
function getMouthHeight()
{
    const pos = webgazer.getTracker().getPositions();
    return pos ? Math.abs(pos[57][1] - pos[62][1]) : 0;
}

// --- анализ эмоций ---
function analyzeEmotion(pageType)
{
    const pos = webgazer.getTracker().getPositions();
    
    // лицо не обнаружено
    if (!pos) return;

    // вычисляем различные параметры лица
    const curMouth = Math.abs(pos[57][1] - pos[62][1]);
    const eyebrowInnerY = (pos[21][1] + pos[24][1]) / 2;
    const eyesY = (pos[27][1] + pos[32][1]) / 2;
    const eyebrowRaised = Math.abs(eyesY - eyebrowInnerY);

    // начальная эмоция
    let emotion = "Нейтральная";

    // рот открыт шире порога, то улыбка
    if (curMouth > userBaseline.threshold)
    {
        emotion = "Положительная (улыбка)";
    }
    // брови подняты выше, чем на 50 пикселей
    else if (eyebrowRaised > 50)
    {
        emotion = "Грусть/удивление";
    }

    // сохраняем эмоцию для последующей записи
    lastEmotion = emotion;

    // делаем запись в sessionData через 1.5 с
    const entry = {
        timestamp: getTimestampWithMillis(),
        page: pageType,
        detected_emotion: emotion
    };
    sessionData.push(entry);
    
    // обновляем окно статистики
    updateStatisticsUI(entry); 
}

// --- генерация тепловой карты ---
function generateHeatmapImage()
{
    // создаём невидимый контейнер для рисования canvas
    const container = document.createElement('div');
    container.style.width = window.innerWidth + 'px';
    container.style.height = window.innerHeight + 'px';
    container.style.position = 'absolute';
    container.style.top = '-9999px'; // убираем за пределы экрана
    document.body.appendChild(container);

    // инициализация библиотеки heatmap.js
    const heatmapInstance = h337.create(
        {
            container: container,
            radius: 60, // радиус размытия точки
            maxOpacity: .6 // максимальная прозрачность
        }
    );

    // передаём массив точек
    heatmapInstance.setData({
        max: 5,
        data: heatMapData
    });

    // выделяем время на отрисовку - 500 мс, сохраняем convas в PNG
    setTimeout(() =>
    {
        const canvas = container.querySelector('canvas');
        const imgURL = canvas.toDataURL("image/png");
        const link = document.createElement('a');
        link.href = imgURL;
        link.download = `heatmap_${curPage}_${Date.now()}.png`;
        link.click();
        container.remove();
    }, 500);

}

// --- окно статистики эмоций ---
function updateStatisticsUI(lastEntry)
{
    let statsBox = document.getElementById('research-stats');
    if (!statsBox)
    {
        // создаём окно, если оно ещё не создано
        statsBox = document.createElement('div');
        statsBox.id = 'research-stats';
        statsBox.style = "position: fixed; \
                        top: 20px; right: 20px; \
                        background: rgba(0, 0, 0, 0.75); \
                        color: #00ff00; \
                        padding: 15px; border-radius: 8px; \
                        z-index: 10000; \
                        font-family: monospace; \
                        border: 1px solid #00ff00";
        document.body.appendChild(statsBox);
    }
    // обновляем содержимое окна
    statsBox.innerHTML = `
            <b>ОТКЛИК:</b> ${lastEntry.detected_emotion}<br>
            <b>СТРАНИЦА:</b> ${lastEntry.page}<br>
            <hr>
            <button onclick="downloadStats()" style= \
                            "width: 100%; cursor: pointer; \
                            background: #00ff00; color: #000; \
                            border: none; font-weight:bold;">JSON ОТЧЕТ</button>`;
}

// сохранение данных в json-файл
function downloadStats()
{
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(sessionData, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute("href", dataStr);
    dlAnchor.setAttribute("download", "experiment_results.json");
    dlAnchor.click();
}

// завершение работы WebGazer после закрытия страницы
window.onbeforeunload = function()
{
    if (webgazer) webgazer.end();
};

// вспомогательная функция для того, чтобы отслеживать не только часы, минуты и секунды, но и миллисекунды
function getTimestampWithMillis()
{
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const seconds = now.getSeconds().toString().padStart(2, '0');
    const ms = now.getMilliseconds().toString().padStart(3, '0');
    return `${hours}:${minutes}:${seconds}:${ms}`;
}