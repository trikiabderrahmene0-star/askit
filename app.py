import json
import time
from datetime import datetime, timezone
import serial
import mysql.connector

# le port usb ou la carte est branchee sur le mac
port = "/dev/cu.usbserial-0001"

# les infos pour se connecter a la base de donnees locale
db_config = {
    "host": "localhost",
    "user": "root",
    "password": "root",
    "database": "serre_db"
}

# fonction qui nettoie et verifie que les donnees recues sont pas claquees
def parse_and_validate(line):
    # on teste si la ligne ressemble bien a du json et pas a un bug de transmission
    try:
        data = json.loads(line)
    except json.JSONDecodeError:
        return None

    # on check si y a bien toutes les infos qu'on attend genre temp, humidite et tout
    cles_requises = {"node", "seq", "temp_c", "hum_pct", "lux"}
    if not isinstance(data, dict) or not cles_requises.issubset(data.keys()):
        return None

    # on force les bons types genre texte, entier ou nombre a virgule
    try:
        node = str(data["node"])
        seq = int(data["seq"])
        temp = float(data["temp_c"])
        hum = float(data["hum_pct"])
        lux = float(data["lux"])

        # on filtre les valeurs absurdes genre si le capteur delire completement
        if not (-20.0 <= temp <= 60.0):
            return None
        if not (0.0 <= hum <= 100.0):
            return None
        if not (0.0 <= lux <= 100000.0):
            return None

        # tout est carre du coup on renvoie le dico propre
        return {"node": node, "seq": seq, "temp_c": temp, "hum_pct": hum, "lux": lux}
    except (ValueError, TypeError):
        return None

# fonction pour balancer les donnees valides direct dans la bdd
def inserer_mesure(mesure):
    # on ouvre la connexion a la base et on prepare le curseur
    conn = mysql.connector.connect(**db_config)
    cur = conn.cursor()
    # on recupere l'heure actuelle en utc pour savoir quand c'est tombe
    date_utc = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S.%f")
    try:
        # on envoie la requete sql pour sauvegarder la ligne
        cur.execute(
            "insert into readings (received_at, node, seq, temp_c, hum_pct, lux) values (%s, %s, %s, %s, %s, %s)",
            (date_utc, mesure["node"], mesure["seq"], mesure["temp_c"], mesure["hum_pct"], mesure["lux"])
        )
        # on valide l'enregistrement dans la base
        conn.commit()
        print("ok :", mesure)
    except mysql.connector.IntegrityError:
        # si le message est deja passe on l'ignore tranquille sans faire planter le script
        print("doublon ignore :", mesure["node"], mesure["seq"])
    finally:
        # quoi qu'il arrive on ferme la porte derriere nous pour pas saturer la base
        cur.close()
        conn.close()

# le coeur du programme qui tourne en boucle a l'infini
if __name__ == "__main__":
    while True:
        try:
            # on ouvre le port serie a 115200 bauds pour ecouter ce que la carte envoie
            with serial.Serial(port, 115200, timeout=2) as ser:
                print("ecoute demarree sur", port)
                while True:
                    # on lit une ligne, on la decode en texte et on vire les espaces inutiles
                    ligne = ser.readline().decode("utf-8", errors="ignore").strip()
                    # si c'est vide on zappe et on attend la suite
                    if not ligne:
                        continue
                    
                    # on passe la ligne au filtre pour voir si c'est propre
                    mesure = parse_and_validate(ligne)
                    if mesure is not None:
                        # si c'est bon on envoie en base
                        inserer_mesure(mesure)
                    else:
                        print("trame invalide rejetee :", ligne)
        except Exception as e:
            # si le cable usb est debranche ou qu'il y a un souci, on attend 3 sec et on reessaie
            print("erreur port", port, ":", e)
            time.sleep(3)