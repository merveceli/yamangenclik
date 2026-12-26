-- ============================================================================
-- Yaman Gençlik — 5. Sınıf Ortaokul Sınav Seviyesi Kelime Havuzu (70 Kelime)
-- ============================================================================
-- • Mevcut tablo şemasını (public.units, public.words) ve tüm RLS politikalarını
--   aynen korur (hiçbir policy silmez veya değiştirmez).
-- • Çift kayıt oluşmaması için hem güvenli benzersiz indeks kontrolü hem de
--   WHERE NOT EXISTS + ON CONFLICT DO NOTHING kullanır.
-- • Supabase SQL Editor'e doğrudan yapıştırılıp güvenle tekrar tekrar çalıştırılabilir.
-- • İçerik:
--     - Mevcut Sınav Seti (34 kelime)
--     - Ekstra 4. ve 5. Ünite Sınav Kelimeleri (36 kelime)
--     - Toplam: 70 onaylı kelime (status = 'approved')
-- ============================================================================

BEGIN;

-- 1. Güvenli benzersiz kontrol (mevcut tabloda çift kayıt yoksa indeks ekler)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM (
      SELECT school_id, lower(btrim(english)) AS norm_en, count(*) AS cnt
      FROM public.words
      GROUP BY school_id, lower(btrim(english))
      HAVING count(*) > 1
    ) dup
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_words_school_english_lower
      ON public.words (school_id, lower(btrim(english)));
  END IF;
END
$$;

-- 2. Her okul için 5 standart ünite yoksa oluştur (varsa mevcut üniteyi yeniden kullan)
WITH seed_units (order_index, title, description) AS (
  VALUES
    (1, '1. Ünite: Okul Yaşamı (School Life)', 'Okul, sınıf eşyaları, kişisel özellikler ve sınav kelimeleri.'),
    (2, '2. Ünite: Sınıf Yaşamı (Classroom Life)', 'Sınıf içi iletişim, teknoloji, filmler ve duygular.'),
    (3, '3. Ünite: Kişisel Yaşam (Personal Life)', 'Günlük rutinler, hobiler, aksiyonlar ve ifadeler.'),
    (4, '4. Ünite: Aile Yaşamı (Family Life)', 'Sağlık, bakım, aile yaşamı ve günlük ihtiyaçlar.'),
    (5, '5. Ünite: Mahallede Yaşam (Life in the Neighbourhood)', 'Yemek, mekanlar, kutlamalar ve mahalle yaşamı.')
)
INSERT INTO public.units (school_id, grade_level, title, description, order_index)
SELECT
  s.id,
  5,
  u.title,
  u.description,
  u.order_index
FROM public.schools s
CROSS JOIN seed_units u
WHERE NOT EXISTS (
  SELECT 1
  FROM public.units existing
  WHERE existing.school_id = s.id
    AND (
      existing.order_index = u.order_index
      OR lower(existing.title) LIKE '%' || lower(split_part(split_part(u.title, '(', 2), ')', 1)) || '%'
      OR lower(existing.title) LIKE '%' || lower(btrim(split_part(split_part(u.title, ':', 2), '(', 1))) || '%'
    )
);

-- 3. 70 sınav kelimesini (34 mevcut + 36 ekstra) uygun üniteye bağlayarak ekle
WITH seed_words (
  unit_no,
  english,
  turkish,
  phonetic,
  example_sentence,
  example_sentence_tr,
  memory_tip,
  difficulty
) AS (
  VALUES
    -- ==================== MEVCUT SINAV SETİ (34 KELİME) ====================
    -- Unit 1: School Life
    (1, 'Smartboard', 'akıllı tahta', '/ˈsmɑːrt.bɔːrd/', 'Our teacher writes examples on the smartboard.', 'Öğretmenimiz örnekleri akıllı tahtaya yazar.', 'Smart (akıllı) + board (tahta).', 1),
    (1, 'Globe', 'küre, dünya küresi', '/ɡloʊb/', 'We look at the globe in Geography class.', 'Coğrafya dersinde dünya küresine bakarız.', 'Global kelimesinden hatırla: dünya küresi.', 1),
    (1, 'Calculator', 'hesap makinesi', '/ˈkæl.kjʊ.leɪ.tər/', 'Use a calculator to check the maths answer.', 'Matematik cevabını kontrol etmek için hesap makinesi kullan.', 'Calculate (hesaplamak) fiilinden gelir.', 2),
    (1, 'Important', 'önemli', '/ɪmˈpɔːr.tənt/', 'Breakfast is very important for students.', 'Kahvaltı öğrenciler için çok önemlidir.', 'Sınavlarda sık çıkan anahtar kelime: önemli.', 1),
    (1, 'Difficult', 'zor', '/ˈdɪf.ɪ.kəlt/', 'This maths question is a bit difficult.', 'Bu matematik sorusu biraz zor.', 'Zıt anlamlısı: easy / simple (kolay/basit).', 1),
    (1, 'Simple', 'basit', '/ˈsɪm.pəl/', 'The teacher explained it in a simple way.', 'Öğretmen bunu basit bir şekilde açıkladı.', 'Sade ve anlaşılır: basit.', 1),
    (1, 'Complete', 'tamamlamak', '/kəmˈpliːt/', 'Please complete the sentences with the words.', 'Lütfen cümleleri kelimelerle tamamlayın.', 'Sınav yönergelerinde sık görülür: tamamla.', 2),
    (1, 'Plural', 'çoğul', '/ˈplʊr.əl/', 'Books is the plural form of book.', 'Books, book kelimesinin çoğul halidir.', 'Plus (+) gibi birden fazla anlamı taşır.', 2),
    (1, 'Bright', 'parlak, zeki', '/braɪt/', 'She is a bright student and learns fast.', 'O zeki bir öğrencidir ve hızlı öğrenir.', 'Hem güneş gibi parlak hem de parlak zekâlı.', 2),

    -- Unit 2: Classroom Life
    (2, 'Meaningful', 'anlamlı', '/ˈmiː.nɪŋ.fəl/', 'She wrote a meaningful poem for her teacher.', 'Öğretmeni için anlamlı bir şiir yazdı.', 'Meaning (anlam) + ful (dolu) = anlamlı.', 2),
    (2, 'Express', 'ifade etmek', '/ɪkˈspres/', 'Music helps us express our feelings.', 'Müzik duygularımızı ifade etmemize yardımcı olur.', 'Duygunu hızlıca (express) dışa vurmak.', 2),
    (2, 'Especially', 'özellikle', '/ɪˈspeʃ.əl.i/', 'I love fruits, especially strawberries.', 'Meyveleri, özellikle çileği çok severim.', 'Special (özel) kelimesinden hatırla.', 2),
    (2, 'Edit', 'düzenlemek', '/ˈed.ɪt/', 'Can you edit your story before printing?', 'Yazdırmadan önce hikâyeni düzenleyebilir misin?', 'Video veya metin editörü: düzenlemek.', 1),
    (2, 'Device', 'cihaz', '/dɪˈvaɪs/', 'A tablet is a useful learning device.', 'Tablet faydalı bir öğrenme cihazıdır.', 'Elektronik aletlerin genel adı: cihaz.', 2),
    (2, 'Trick', 'hile, numara', '/trɪk/', 'He showed us a cool magic trick.', 'Bize havalı bir sihir numarası gösterdi.', 'Kısa yol, zekice numara veya hile.', 1),
    (2, 'Amusing', 'eğlenceli, komik', '/əˈmjuː.zɪŋ/', 'The puppet show was very amusing.', 'Kukla gösterisi çok eğlenceliydi.', 'Eş anlamlısı: funny / entertaining.', 2),
    (2, 'Improve', 'geliştirmek', '/ɪmˈpruːv/', 'Reading every day helps improve your English.', 'Her gün okumak İngilizceni geliştirmeye yardımcı olur.', 'Pro (profesyonel) seviyesine çıkarmak gibi düşün.', 2),
    (2, 'Access', 'erişim, ulaşmak', '/ˈæk.ses/', 'Students can access the library online.', 'Öğrenciler kütüphaneye çevrimiçi erişebilir.', 'İnternete erişim sağlama: access.', 2),
    (2, 'Poor', 'fakir, zayıf', '/pʊr/', 'He got a poor mark because he did not study.', 'Çalışmadığı için zayıf bir not aldı.', 'Hem maddi açıdan fakir hem de yetersiz/zayıf.', 1),

    -- Unit 3: Personal Life
    (3, 'Skateboard', 'kaykay', '/ˈskeɪt.bɔːrd/', 'My brother rides his skateboard in the park.', 'Erkek kardeşim parkta kaykayına biner.', 'Skate (kaymak) + board (tahta).', 1),
    (3, 'Jump', 'zıplamak', '/dʒʌmp/', 'The frog can jump very high.', 'Kurbağa çok yükseğe zıplayabilir.', 'Yukarı doğru sıçrama sesi gibi: jump!', 1),
    (3, 'Jogging', 'hafif tempolu koşu', '/ˈdʒɑː.ɡɪŋ/', 'We go jogging every Sunday morning.', 'Her pazar sabahı hafif tempolu koşuya gideriz.', 'Koşu bandında rahat koşu = jogging.', 1),
    (3, 'Make smile', 'gülümsetmek', '/meɪk smaɪl/', 'Kind words always make people smile.', 'Nazik sözler insanları her zaman gülümsetir.', 'Make (ettirmek) + smile (gülümsemek).', 1),
    (3, 'Make sb laugh', 'birini güldürmek', '/meɪk ˈsʌm.bə.di læf/', 'My best friend can always make me laugh.', 'En iyi arkadaşım beni her zaman güldürebilir.', 'sb = somebody (birisi) + laugh (kahkahayla gülmek).', 2),
    (3, 'Superpower', 'süper güç', '/ˈsuː.pər.paʊ.ər/', 'Flying is my favourite superpower.', 'Uçmak en sevdiğim süper güçtür.', 'Super (süper) + power (güç).', 1),
    (3, 'Keep secret', 'sır tutmak', '/kiːp ˈsiː.krət/', 'A true friend knows how to keep a secret.', 'Gerçek bir arkadaş sır tutmayı bilir.', 'Keep (saklamak/tutmak) + secret (sır).', 2),
    (3, 'Be afraid of', '...den korkmak', '/biː əˈfreɪd əv/', 'Do not be afraid of making mistakes.', 'Hata yapmaktan korkma.', 'Afraid of + isim/fiil(-ing): ...den korkmak.', 2),
    (3, 'Spin', 'döndürmek, dönmek', '/spɪn/', 'Spin the wheel to choose a new word.', 'Yeni bir kelime seçmek için çarkı döndür.', 'Fidget spinner (stres çarkı) kelimesinden hatırla.', 1),

    -- Unit 4: Family Life
    (4, 'Life jacket', 'can yeleği', '/laɪf ˈdʒæk.ɪt/', 'Wear a life jacket on the boat.', 'Teknede can yeleği giy.', 'Life (hayat/can) + jacket (yelek/ceket).', 1),

    -- Unit 5: Life in the Neighbourhood
    (5, 'Delicious', 'lezzetli', '/dɪˈlɪʃ.əs/', 'This homemade soup is delicious!', 'Bu ev yapımı çorba çok lezzetli!', 'Lezzetiyle ağız sulandıran yemek: delicious.', 1),
    (5, 'Recipe', 'tarif', '/ˈres.ə.pi/', 'My grandma shared her cake recipe with us.', 'Büyükannem kek tarifini bizimle paylaştı.', 'Yemek kitabı tarifi: recipe.', 2),
    (5, 'Cook', 'aşçı, pişirmek', '/kʊk/', 'My uncle is a cook and makes tasty pasta.', 'Amcam bir aşçıdır ve lezzetli makarna yapar.', 'Hem fiil (pişirmek) hem isim (aşçı).', 1),
    (5, 'Cosy', 'rahat, sıcak, konforlu', '/ˈkoʊ.zi/', 'Our living room feels very cosy in winter.', 'Oturma odamız kışın çok sıcak ve rahat hissettirir.', 'İngiliz yazımı: cosy (Amerikan: cozy).', 2),
    (5, 'Location', 'konum, lokasyon', '/loʊˈkeɪ.ʃən/', 'Tell me the location of the new library.', 'Bana yeni kütüphanenin konumunu söyle.', 'Harita üzerindeki lokasyon/konum.', 1),

    -- ============= EKSTRA 4. VE 5. ÜNİTE SINAV KELİMELERİ (36 KELİME) =============
    -- Unit 1: School Life (Kişilik sıfatları)
    (1, 'Brave', 'cesur', '/breɪv/', 'The brave firefighter saved the kitten.', 'Cesur itfaiyeci yavru kediyi kurtardı.', 'Korkusuz kahraman: brave.', 1),
    (1, 'Honest', 'dürüst', '/ˈɑː.nɪst/', 'An honest student always tells the truth.', 'Dürüst bir öğrenci her zaman doğruyu söyler.', 'Baştaki h harfi okunmaz: "anist".', 2),
    (1, 'Helpful', 'yardımsever', '/ˈhelp.fəl/', 'Kerem is very helpful to his classmates.', 'Kerem sınıf arkadaşlarına karşı çok yardımseverdir.', 'Help (yardım) + ful = yardımsever.', 1),
    (1, 'Hardworking', 'çalışkan', '/ˌhɑːrdˈwɜːr.kɪŋ/', 'Hardworking students review every day.', 'Çalışkan öğrenciler her gün tekrar yapar.', 'Hard (sıkı) + working (çalışan).', 1),
    (1, 'Lazy', 'tembel', '/ˈleɪ.zi/', 'Do not be lazy; finish your project today.', 'Tembel olma; projeni bugün bitir.', 'Zıt anlamlısı: hardworking (çalışkan).', 1),

    -- Unit 2: Classroom Life (Filmler ve duygular)
    (2, 'Frightening', 'korkutucu', '/ˈfraɪ.tən.ɪŋ/', 'I do not watch frightening films at night.', 'Gece korkutucu filmler izlemem.', 'Fright (korku) kelimesinden gelir.', 2),
    (2, 'Boring', 'sıkıcı', '/ˈbɔːr.ɪŋ/', 'The long movie was a bit boring.', 'Uzun film biraz sıkıcıydı.', 'Zıt anlamlısı: exciting / interesting.', 1),
    (2, 'Exciting', 'heyecan verici', '/ɪkˈsaɪ.tɪŋ/', 'The school trip will be very exciting.', 'Okul gezisi çok heyecan verici olacak.', 'Macera dolu, enerji veren: exciting.', 1),
    (2, 'Comedy', 'komedi', '/ˈkɑː.mə.di/', 'We laughed a lot during the comedy.', 'Komedi sırasında çok güldük.', 'Türkçedeki "komedi" ile aynı.', 1),
    (2, 'Cartoon', 'çizgi film', '/kɑːrˈtuːn/', 'Children love watching a funny cartoon.', 'Çocuklar komik bir çizgi film izlemeyi sever.', 'TV''deki çizgi film: cartoon.', 1),
    (2, 'Character', 'karakter', '/ˈkær.ək.tər/', 'Who is your favourite cartoon character?', 'En sevdiğin çizgi film karakteri kim?', 'Hikâye veya film kişisi: karakter.', 1),
    (2, 'Ticket', 'bilet', '/ˈtɪk.ɪt/', 'Buy a ticket before entering the cinema.', 'Sinemaya girmeden önce bir bilet al.', 'Konser/sinema/otobüs bileti.', 1),
    (2, 'Cinema', 'sinema', '/ˈsɪn.ə.mə/', 'Let us go to the cinema this Saturday.', 'Bu cumartesi sinemaya gidelim.', 'Türkçedeki "sinema" ile aynı.', 1),

    -- Unit 3: Personal Life (Günlük rutinler)
    (3, 'Take a nap', 'şekerleme yapmak', '/teɪk ə næp/', 'I sometimes take a nap after school.', 'Okuldan sonra bazen şekerleme yaparım.', 'Kısa gündüz uykusu = nap.', 2),
    (3, 'Get dressed', 'giyinmek', '/ɡet drest/', 'I get dressed after I wash my face.', 'Yüzümü yıkadıktan sonra giyinirim.', 'Dress (elbise/giysi) → get dressed.', 1),
    (3, 'Brush teeth', 'diş fırçalamak', '/brʌʃ tiːθ/', 'Brush your teeth twice every day.', 'Dişlerini her gün iki kez fırçala.', 'Brush (fırça/fırçalamak) + teeth (dişler).', 1),
    (3, 'Arrive at school', 'okula varmak', '/əˈraɪv æt skuːl/', 'I arrive at school at half past eight.', 'Saat sekiz buçukta okula varırım.', 'Arrive at + mekân: bir yere varmak.', 2),
    (3, 'Do homework', 'ödev yapmak', '/duː ˈhoʊm.wɜːrk/', 'We do our homework before dinner.', 'Akşam yemeğinden önce ödevimizi yaparız.', 'Home (ev) + work (iş/ödev).', 1),

    -- Unit 4: Family Life (Sağlık ve bakım — 4. Ünite sınav seti)
    (4, 'Appointment', 'randevu', '/əˈpɔɪnt.mənt/', 'I have a dentist appointment tomorrow.', 'Yarın diş hekimi randevum var.', 'Doktor/dişçi görüşme saati: appointment.', 2),
    (4, 'Medicine', 'ilaç', '/ˈmed.ɪ.sən/', 'Take your medicine after breakfast.', 'İlacını kahvaltıdan sonra al.', 'Medikal kelimesinden hatırla: ilaç.', 1),
    (4, 'Temperature', 'ateş, sıcaklık', '/ˈtem.prə.tʃər/', 'He has a high temperature and needs rest.', 'Yüksek ateşi var ve dinlenmeye ihtiyacı var.', 'Termometrenin ölçtüğü değer: ateş/sıcaklık.', 2),
    (4, 'Have a rest', 'dinlenmek', '/hæv ə rest/', 'You look tired; please have a rest.', 'Yorgun görünüyorsun; lütfen dinlen.', 'Rest = dinlenme/mola.', 1),
    (4, 'Stay in bed', 'yatakta kalmak', '/steɪ ɪn bed/', 'She should stay in bed for two days.', 'İki gün yatakta kalmalı.', 'Stay (kalmak) + in bed (yatakta).', 1),
    (4, 'Headache', 'baş ağrısı', '/ˈhed.eɪk/', 'I have a headache, so I turned off the TV.', 'Baş ağrım var, bu yüzden TV''yi kapattım.', 'Head (baş) + ache (ağrı).', 1),
    (4, 'Toothache', 'diş ağrısı', '/ˈtuːθ.eɪk/', 'He has a toothache after eating sweets.', 'Tatlı yedikten sonra diş ağrısı var.', 'Tooth (diş) + ache (ağrı).', 1),
    (4, 'Sore throat', 'boğaz ağrısı', '/sɔːr θroʊt/', 'Drink warm tea for a sore throat.', 'Boğaz ağrısı için ılık çay iç.', 'Sore (ağrılı/tahriş olmuş) + throat (boğaz).', 2),
    (4, 'Blanket', 'battaniye', '/ˈblæŋ.kɪt/', 'Put a warm blanket over the baby.', 'Bebeğin üstüne sıcak bir battaniye ört.', 'Kışın üstümüze çektiğimiz örtü: battaniye.', 1),
    (4, 'Tissue', 'kağıt mendil', '/ˈtɪʃ.uː/', 'Can you pass me a tissue, please?', 'Bana bir kağıt mendil uzatabilir misin?', 'Hapşırırken kullanılan mendil: tissue.', 1),
    (4, 'Healthy', 'sağlıklı', '/ˈhel.θi/', 'Eat vegetables to stay healthy.', 'Sağlıklı kalmak için sebze ye.', 'Health (sağlık) + y = sağlıklı.', 1),

    -- Unit 5: Life in the Neighbourhood (Kutlamalar ve etkinlikler — 5. Ünite sınav seti)
    (5, 'Celebrate', 'kutlamak', '/ˈsel.ə.breɪt/', 'We celebrate my sister''s birthday on Friday.', 'Cuma günü kız kardeşimin doğum gününü kutlarız.', 'Kutlama (celebration) fiili: celebrate.', 2),
    (5, 'Invitation card', 'davetiye', '/ˌɪn.vɪˈteɪ.ʃən kɑːrd/', 'I made an invitation card for the party.', 'Parti için bir davetiye hazırladım.', 'Invite (davet etmek) → invitation card.', 2),
    (5, 'Decorate', 'süslemek', '/ˈdek.ə.reɪt/', 'Let us decorate the room with ribbons.', 'Odayı kurdelelerle süsleyelim.', 'Dekorasyon yapmaktan hatırla: süslemek.', 1),
    (5, 'Balloon', 'balon', '/bəˈluːn/', 'We blew up twenty colourful balloons.', 'Yirmi tane renkli balon şişirdik.', 'Türkçedeki "balon" ile çok benzer.', 1),
    (5, 'Beverage', 'içecek', '/ˈbev.ər.ɪdʒ/', 'Orange juice is a healthy beverage.', 'Portakal suyu sağlıklı bir içecektir.', 'Drink kelimesinin resmi eş anlamlısı: içecek.', 2),
    (5, 'Gift', 'hediye', '/ɡɪft/', 'Thank you for the wonderful birthday gift!', 'Harika doğum günü hediyesi için teşekkür ederim!', 'Eş anlamlısı: present (hediye).', 1),
    (5, 'Guest', 'misafir', '/ɡest/', 'Every guest received a small thank-you note.', 'Her misafir küçük bir teşekkür notu aldı.', 'Eve/partiye davetli konuk: misafir.', 1)
),
resolved_units AS (
  SELECT DISTINCT ON (s.id, sw.unit_no)
    s.id AS school_id,
    sw.unit_no,
    u.id AS unit_id
  FROM public.schools s
  CROSS JOIN (SELECT DISTINCT unit_no FROM seed_words) sw
  LEFT JOIN public.units u
    ON u.school_id = s.id
   AND (
     u.order_index = sw.unit_no
     OR (sw.unit_no = 1 AND (lower(u.title) LIKE '%school%' OR lower(u.title) LIKE '%okul%'))
     OR (sw.unit_no = 2 AND (lower(u.title) LIKE '%classroom%' OR lower(u.title) LIKE '%sınıf%'))
     OR (sw.unit_no = 3 AND (lower(u.title) LIKE '%personal%' OR lower(u.title) LIKE '%kişisel%'))
     OR (sw.unit_no = 4 AND (lower(u.title) LIKE '%family%' OR lower(u.title) LIKE '%aile%'))
     OR (sw.unit_no = 5 AND (lower(u.title) LIKE '%neighbour%' OR lower(u.title) LIKE '%neighbor%' OR lower(u.title) LIKE '%mahalle%'))
   )
  ORDER BY s.id, sw.unit_no, (CASE WHEN u.order_index = sw.unit_no THEN 0 ELSE 1 END), u.created_at ASC
)
INSERT INTO public.words (
  school_id,
  unit_id,
  english,
  turkish,
  phonetic,
  example_sentence,
  example_sentence_tr,
  memory_tip,
  difficulty,
  status
)
SELECT
  s.id,
  ru.unit_id,
  sw.english,
  sw.turkish,
  sw.phonetic,
  sw.example_sentence,
  sw.example_sentence_tr,
  sw.memory_tip,
  sw.difficulty,
  'approved'
FROM public.schools s
CROSS JOIN seed_words sw
LEFT JOIN resolved_units ru
  ON ru.school_id = s.id
 AND ru.unit_no = sw.unit_no
WHERE NOT EXISTS (
  SELECT 1
  FROM public.words w
  WHERE w.school_id = s.id
    AND lower(btrim(w.english)) = lower(btrim(sw.english))
)
ON CONFLICT DO NOTHING;

COMMIT;
