// Let It Ring: a short film of one minute, made with the game's own street, garage, people and lamps. film.js plays it like a cutscene.
export default String.raw`
== ring | 0 | cut
@ garage
* black
* shutter 0 now
* dim .10
* kaz at 7.0 -12.9 -60
* kaz hold phone
* kaz mood sad
* kaz look down
* mika at 10.2 15.0 78
* mika mood sad
* mika look 10.45 15.9 1.5
* wait .4
* cam 1.6 -15.6 1.0 to 2.6 -14.6 1.25 look kaz fov 34 secs 8 aside .9
* fade in 1.8
* wait 2.5
* cam 8.3 -14.6 1.62 to 8.05 -14.3 1.62 look kaz fov 27 secs 7 aside -.22
kaz [warm, keep, after .7] Hey, old man. It's me. Same night, same time.
* cam 9.2 14.2 1.50 to 9.7 14.7 1.52 look 10.45 15.94 1.5 fov 30 secs 4
* wait 1.9
* cam 6.2 -14.4 1.60 to 6.35 -14.15 1.60 look kaz fov 25 secs 9 aside .16
kaz [sad, keep, look down, after .5] I know. You're not going to pick up.
kaz [warm, keep, look 14 -16 2.2, after .3] I just like to hear it ring. Makes it feel like you're only slow getting to the phone.
* cam 10.95 15.55 1.50 to 10.85 15.5 1.52 look mika fov 24 secs 6 aside .12
* mika mood plead
* wait 2.4
* cam 7.9 -14.1 1.56 to 7.7 -13.85 1.58 look kaz fov 21 secs 8 aside -.12
kaz [plead, cry, keep, look down, after .9] I'm sorry I wasn't there. I should have been there.
* mika hold handset
* cam 9.0 13.9 1.50 to 9.15 14.1 1.52 look 10.45 15.94 1.45 fov 32 secs 4
* wait 1.5
* kaz look up
* cam 8.0 -14.2 1.56 to 7.95 -14.1 1.56 look kaz fov 25 secs 6 aside -.14
* kaz mood shocked
* wait .5
kaz [shocked, keep, look 12 -20 1.6, after .5] Hello? Hello?
* mika at 10.1 15.1 -118
* mika hold handset
* cam 9.95 13.75 1.56 to 9.98 13.95 1.56 look mika fov 21 secs 9 aside -.12 lift .03
mika [plead, keep, look down, before .4, after .3] Three years, Kaz. Every year you let it ring. And every year, I stand here and listen.
* cam 6.1 -14.3 1.58 to 6.3 -14.0 1.58 look kaz fov 25 secs 6 aside .14
kaz [plead, keep, look 12 -20 1.9, after .3] Mika? Why didn't you ever pick up?
* cam 9.55 14.1 1.55 to 9.62 14.22 1.55 look mika fov 21 secs 7 aside .10
mika [plead, cry, keep, look 7.5 0 1.3, before .5, after .9] Because if I picked up, you'd stop calling.
* cam 7.7 -14.1 1.57 to 7.55 -13.9 1.57 look kaz fov 20 secs 7 aside -.10
* kaz mood plead
* wait .8
kaz [plead, cry, keep, look down, after .4] I didn't think anybody was home.
* cam 9.95 13.75 1.56 to 9.98 13.95 1.56 look mika fov 20 secs 9 aside -.10 lift .03
mika [sad, keep, look down, after .3] Somebody was always home.
mika [happy, keep, look 7.5 -12 1.6, after .3] Turn around, you idiot.
* mika hold none
* mika at 7.5 2.2 -90
* mika mood warm
* mika look kaz
* cam 6.2 -15.6 1.45 to 6.5 -14.9 1.55 look 7.4 0 1.5 fov 40 secs 8
* dim 1.15
* shutter 3.3
* light 7.5 -3.8 2.9 13 3.6 2.4 1.3
* wait .7
* kaz turn 88
* wait 1.9
* light 7.9 -10.6 1.9 4 1.5 1.0 .55
* cam 8.0 -11.0 1.55 to 7.85 -11.4 1.56 look kaz fov 15 secs 6 aside -.10
* kaz hold none
* kaz look mika
* kaz mood plead
* wait 1.2
* kaz mood warm
* wait 1.3
* cam 7.4 -14.6 1.25 to 7.4 -13.6 1.35 look 7.5 0 1.35 fov 36 secs 9
* kaz walk 7.5 .7 2.6
* wait 2.6
* mika walk 7.5 1.35 .9
* cam 3.6 -4.6 1.35 to 4.1 -4.0 1.40 look 7.45 1.0 1.32 fov 19 secs 9
* wait 3.3
* kaz do hug mika
* mika do hug kaz
* wait 3.4
* cam 7.5 -12.2 1.8 to 7.5 -15.4 2.4 look 7.5 0 1.9 fov 40 secs 7
* wait 2.2
* fade out 2.2
* wait 3.8`;
