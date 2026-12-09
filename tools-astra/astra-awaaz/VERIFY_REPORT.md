# ASTRA Awaaz — verify report

**49/49 PASS**  (dummy aawaz par; asli TTS model yahan nahi chale)

| Hissa | Jaanch | Naapa | Seema | Nateeja |
|---|---|---|---|---|
| voices | 16 aawazein bani | 16 | = 16 | PASS |
| voices | sabse paas wali do aawazon ka fark vs ek hi aawaz ka apna fark | 0.91 vs 0.55 | har jodi ek aawaz ke apne fark se zyada | PASS |
| voices | ausat fark (ek aawaz ke apne fark ka guna) | 5.9x | > 3x | PASS |
| voices | 16 aawazein banane ka samay (dummy) | 25.9s | < 60s | PASS |
| voices | auto-cast 10 anjaan kirdaar: sabse paas ka fark | 0.79 | > 0.1 | PASS |
| voices | auto-cast tay (same naam = same aawaz) | True | True | PASS |
| realism | sawaal: aakhir mein sur upar (st) | 0.81 | > +0.5 | PASS |
| realism | vaakya: aakhir mein sur neeche (st) | -0.87 | < -0.5 | PASS |
| realism | vismay: 30% par chhalaang (st) | 1.21 | > +0.8 | PASS |
| realism | jitter: pitch ki chhoti lehar (cents) | 16.6 | 8-40 | PASS |
| realism | shimmer: volume lehar (dB std) | 0.69 | > 0.4 | PASS |
| realism | breathiness: 3kHz+ hawa badhi (dB) | 140.6999969482422 | > +20 | PASS |
| realism | saans ki aawaz bani, NaN nahi | True | True | PASS |
| realism | de-ess: 's' band dabaa (dB) | -6.900000095367432 | < -2 | PASS |
| realism | de-ess: saaf aawaz ko nahi chhedta (dB) | 0.0 | < 0.5 | PASS |
| realism | formant 1.15: gale ka size (centroid guna) | 1.189 | 1.08-1.25 | PASS |
| realism | pitch -4 st: 140 Hz -> Hz | 111.1 | ~111 (+/-4) | PASS |
| realism | whisper: gale ki aawaz hati (voiced frames) | 1.00 -> 0.04 | 60% se kam | PASS |
| brain | bhaav pehchaan (32 lines, bina LLM) | 97% | >= 80% | PASS |
| brain | likha tag hamesha jeetta hai | happy | happy | PASS |
| brain | LLM mara hua: phir bhi sahi jawab | scared | scared | PASS |
| brain | LLM 3 baar fail -> band (circuit breaker) | True | True | PASS |
| brain | mara hua LLM se der | 0.0s | < 15s | PASS |
| brain | phrases: sawaal/trail/vismay pehchaane | ['question', 'trail', 'exclaim'] | [question, trail, exclaim] | PASS |
| brain | '...' ke baad saans | True | True | PASS |
| brain | sutradhaar kirdaar ka bhaav nahi churaata | sad 0.32 | weak nahi, intensity < 0.5 | PASS |
| judge | saaf > clipped | 97.9 vs 60.4 | saaf jeete | PASS |
| judge | darr mein zindagi wali > sapaat | 97.9 vs 61.7 | zindagi wali jeete | PASS |
| judge | sahi speed > 2x tez | 97.9 vs 75.8 | sahi speed jeete | PASS |
| judge | kirdaar ki pehchaan: same > alag | 0.915 vs 0.039 | same jeete | PASS |
| listener | pitch 180 Hz | 179.8 | +/-5 | PASS |
| listener | bolne ki speed 4/s | 3.66 | +/-0.8 | PASS |
| listener | pitch zindagi (sine 3st, std 2.12) | 2.06 | +/-0.5 | PASS |
| listener | gunj 0.4s | 0.32 | +/-25% | PASS |
| listener | gunj 1.0s | 1.15 | +/-25% | PASS |
| listener | gunj 2.0s | 2.1 | +/-25% | PASS |
| listener | background 20dB tez -> naap ka farak | 19.9 | 15-25 | PASS |
| robust | anjaan SFX | chala, NaN nahi | crash/NaN nahi | PASS |
| robust | anjaan kirdaar | chala, NaN nahi | crash/NaN nahi | PASS |
| robust | bada overlap | chala, NaN nahi | crash/NaN nahi | PASS |
| robust | lambi line | chala, NaN nahi | crash/NaN nahi | PASS |
| robust | bina scene | chala, NaN nahi | crash/NaN nahi | PASS |
| robust | khaali kahani: saaf error | Kahani mein galti: kahani mein ek bhi di | saaf error | PASS |
| fix | episode score bigda hua -> sudhra | 74.2 -> 96.5 | >= +10 | PASS |
| fix | dialogue vs background (lakshya 16) | 7.0 -> 14.6 | lakshya ke paas | PASS |
| fix | lines ka gap (lakshya 0.5s) | 0.92 -> 0.39 | lakshya ke paas | PASS |
| fix | gunj kam hui (rt60) | 1.06 -> 0.9 | kam ya barabar | PASS |
| fix | poora sudhaar ka samay (dummy, 6 lines) | 18s | < 240s | PASS |
| fix | anubhav save hua (agli baar wahin se) | True | True | PASS |