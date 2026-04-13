import json

file_name = 'experiment/res_22.json'

try:
    with open(file_name, 'r', encoding='utf-8') as f:
        data = json.load(f)

    print("Файл был успешно прочитан")
    for entry in data:
        print(f"[{entry['timestamp']}] | Страница: {entry['page']} | Эмоция: {entry['detected_emotion']}")

except FileNotFoundError:
    print("Файл не найден. Убедитесь, что он в нужной папке и вообще существует.")