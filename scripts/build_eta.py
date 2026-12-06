"""Rebuild the interactive distance/traffic grid from the Livraison cleaned CSV."""
import json
import sys
from pathlib import Path
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

data = pd.read_csv(sys.argv[1])
features = data.drop(columns="delivery_time_min")
train, _, target, _ = train_test_split(features, data.delivery_time_min, random_state=42, test_size=.2)
scaled = ["delivery_person_age","delivery_person_ratings","distance_km","order_hour"]
scaler = StandardScaler().fit(train[scaled])
train = train.copy()
train[scaled] = scaler.transform(train[scaled])
model = RandomForestRegressor(n_estimators=300, max_depth=30, min_samples_leaf=2, max_features="sqrt", random_state=42,n_jobs=2)
model.fit(train,target)
rows = []
for traffic in range(4):
    for distance in range(1,26):
        row = dict.fromkeys(features.columns, 0)
        row.update(delivery_person_age=30,delivery_person_ratings=4.7,distance_km=distance,order_hour=19,traffic=traffic,vehicle_condition=1,multiple_deliveries=1,weather_Sunny=1,vehicle_type_motorcycle=1)
        rows.append(row)
grid = pd.DataFrame(rows)
grid[scaled] = scaler.transform(grid[scaled])
path = Path(__file__).resolve().parents[1] / "public/assets/eta.json"
path.write_text(json.dumps(model.predict(grid).reshape(4,25).round(1).tolist()))
