#pragma once
// Input bits 0..4 = GRYBO, 5..8 = directions, 9 = View, 10 = Menu.
inline unsigned decode(const unsigned char *p, unsigned n) {
    if (n < 7) return 0;
    return ((p[5]|p[6])&31) | ((p[1]&15)<<5)
        | ((p[0]&8)?512:0) | ((p[0]&4)?1024:0);
}
struct Player {
    unsigned prior=0, held=0, consumed=0;
    bool five=true, strum=false;
    template<class Output> void update(unsigned input, Output send) {
        unsigned frets=input & (five?31:15);
        unsigned stroke=(input & ~prior) & 96;
        unsigned buttons=input & ~31u;
        consumed &= input;
        if(strum && frets) consumed |= input & 96;
        buttons &= ~consumed;
        if (strum && frets) {
            buttons &= ~96u;
            if (stroke) send(held & ~31u); // re-attack a held chord
            else frets &= held;
        }
        prior=input;
        held=frets|buttons;
        send(held);
    }
};
