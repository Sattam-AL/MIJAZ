# مَجاز | MIJAZ
**منظومة التفاعل الذكي المتكيّف — التقنية تتكيّف معك، لا العكس**

🌐 **الموقع:** https://sattam-al.github.io/MIJAZ/  
🎬 **الفيديو التوضيحي:** [assets/mijaz-video.mp4](assets/mijaz-video.mp4)  
📄 **ملف المشروع:** [docs/MIJAZ-Project-File.pdf](docs/MIJAZ-Project-File.pdf)

## نبذة
مَجاز سوار ذكي يستقبل الأوامر بالصوت أو الحركة أو إشارات العضلات (EMG)، ويرد بالاهتزاز، ومحرك ذكاء اصطناعي داخله يتعلم أي وسيلة تنجح مع كل شخص ويقترحها عليه. المشروع موجّه للجميع، والأولوية لذوي الإعاقة الحركية وكبار السن.

## جوهر الابتكار: محرك التفاعل المتكيّف
- **درجة ثقة** لكل أمر، و**توقف آمن** للأوامر الحساسة منخفضة الثقة.
- **مؤشر ملاءمة الوسيلة** = (وزن ١ × نسبة النجاح) + (وزن ٢ × سرعة التنفيذ) − (وزن ٣ × المحاولات الزائدة).
- **اختيار الوسيلة** بخوارزمية Contextual Bandit تراعي الضجيج والرعشة.
- **ملف تفاعل شخصي** يتحدّث بعد كل محاولة.

## محتويات المستودع
| المسار | المحتوى |
| --- | --- |
| `index.html` | صفحة المشروع (GitHub Pages) |
| `assets/` | الفيديو التوضيحي والصور |
| `docs/` | ملف المشروع الكامل |
| `prototype/engine/` | محاكاة محرك التفاعل المتكيّف (Python) |
| `prototype/firmware/` | هيكل برنامج السوار (ESP32-S3) |

## تشغيل محاكاة المحرك
```bash
cd prototype/engine
python demo.py
```

## الفريق
- **لمى:** تطوير الفكرة، ودراسة احتياج المستخدمين، ونموذج العمل، والعرض.
- **سطام الشمري:** العتاد والحساسات، ومحرك التفاعل المتكيّف، وتطبيق الجوال.
- **أريام التمياط:** نماذج الذكاء الاصطناعي للتعرف، وطباعة الغلاف ثلاثي الأبعاد.

---
**English:** MIJAZ is a multimodal smart wristband (voice, gesture, EMG, haptics) with an Adaptive Interaction Engine that learns which modality works best for each user, stops safely on low-confidence sensitive commands, and suggests a better modality after repeated failures. Built for the Al-Ahsa International Innovation & Invention Competition.
