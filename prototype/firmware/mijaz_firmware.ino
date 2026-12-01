/*
  MIJAZ wristband — firmware skeleton (ESP32-S3)
  Status: early prototype structure. Sensor reading and haptics are wired;
  recognition models (TensorFlow Lite Micro) are added in the next phase.

  Hardware:
    - ESP32-S3
    - IMU (MPU6050) on I2C        : gestures + tremor level
    - MyoWare 2.0 EMG -> ADC pin  : forearm muscle signals
    - INMP441 I2S microphone      : voice commands + ambient noise level
    - Vibration motor (via transistor) on HAPTIC_PIN
*/
#include <Wire.h>

const int EMG_PIN = 4;
const int HAPTIC_PIN = 5;
const int MPU_ADDR = 0x68;

const float THRESHOLD_NORMAL = 0.60;
const float THRESHOLD_SENSITIVE = 0.85;

void haptic(int pulses, int ms) {
  for (int i = 0; i < pulses; i++) {
    digitalWrite(HAPTIC_PIN, HIGH); delay(ms);
    digitalWrite(HAPTIC_PIN, LOW);  delay(ms);
  }
}

void readIMU(int16_t &ax, int16_t &ay, int16_t &az) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x3B);
  Wire.endTransmission(false);
  Wire.requestFrom(MPU_ADDR, 6, true);
  ax = Wire.read() << 8 | Wire.read();
  ay = Wire.read() << 8 | Wire.read();
  az = Wire.read() << 8 | Wire.read();
}

// Placeholder: returns recognition confidence (0..1) from the on-device model
float recognizeGesture() { return 0.0; }
float recognizeEMG()     { return 0.0; }
float recognizeVoice()   { return 0.0; }

// Safe stop: never execute a sensitive command below the threshold
bool allowExecute(float confidence, bool sensitive) {
  float thr = sensitive ? THRESHOLD_SENSITIVE : THRESHOLD_NORMAL;
  if (confidence < thr) {
    haptic(2, 120);   // "please confirm" pattern
    return false;
  }
  haptic(1, 200);     // "done" pattern
  return true;
}

void setup() {
  Serial.begin(115200);
  pinMode(HAPTIC_PIN, OUTPUT);
  Wire.begin();
  Wire.beginTransmission(MPU_ADDR); Wire.write(0x6B); Wire.write(0); Wire.endTransmission(true);
  haptic(1, 150);
  Serial.println("MIJAZ ready");
}

void loop() {
  int16_t ax, ay, az;
  readIMU(ax, ay, az);
  int emg = analogRead(EMG_PIN);
  // Stream raw data for dataset collection (CSV): ax,ay,az,emg
  Serial.printf("%d,%d,%d,%d\n", ax, ay, az, emg);
  delay(10);  // ~100 Hz
}
