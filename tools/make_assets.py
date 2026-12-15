#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460) do ARA 708 com PIL.

A cena é a portaria da UI: guarita com toldo listrado à esquerda, livro
de visitas aberto à direita com crachás e carimbos, cancela embaixo.
Os dados são os reais da demo (projeto fictício de exemplo/):
13 declaradas, 10 desatualizadas (5 major, 3 minor, 2 patch),
4 vulnerabilidades, score 41/100 (nota D). O GIF (12 quadros) anima a
cancela subindo e descendo e a luz de alerta piscando.
"""

import math
import os

from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
LARGURA, ALTURA = 820, 460

PAREDE = (91, 102, 80)
CREME = (244, 236, 216)
CREME_ESCURO = (217, 207, 176)
VERDE = (36, 64, 44)
VERDE_CLARO = (46, 125, 79)
VERMELHO = (179, 38, 30)
AMBAR = (201, 138, 0)
AZUL = (47, 93, 138)
TINTA = (46, 59, 42)
CINZA_TEXTO = (90, 83, 64)


def fonte(nome, tamanho):
    caminhos = [
        f"/usr/share/fonts/truetype/dejavu/{nome}",
        f"/usr/share/fonts/truetype/liberation/{nome}",
    ]
    for caminho in caminhos:
        if os.path.exists(caminho):
            return ImageFont.truetype(caminho, tamanho)
    return ImageFont.load_default()


SERIF_B = lambda t: fonte("DejaVuSerif-Bold.ttf", t)
MONO = lambda t: fonte("DejaVuSansMono.ttf", t)
MONO_B = lambda t: fonte("DejaVuSansMono-Bold.ttf", t)
SANS_B = lambda t: fonte("DejaVuSans-Bold.ttf", t)

# (nome, instalada -> recente, cor do crachá, carimbo)
LINHAS = [
    ("jsonwebtoken", "8.5.1 -> 9.0.2", VERMELHO, "OCORRENCIA"),
    ("lodash", "4.17.20 -> 4.17.21", VERMELHO, "OCORRENCIA"),
    ("axios", "0.27.2 -> 1.7.9", VERMELHO, "OCORRENCIA"),
    ("eslint", "8.57.0 -> 9.17.0", VERMELHO, "CRACHA VENCIDO"),
    ("express", "4.18.2 -> 4.21.2", AMBAR, "RENOVAR"),
    ("debug", "4.3.4 -> 4.3.7", AZUL, "CARIMBO"),
    ("chalk", "5.3.0 -> 5.3.0", VERDE_CLARO, "EM DIA"),
]


def carimbo(base, texto, centro, cor, angulo=-5):
    """Carimbo de borracha: retângulo vazado + texto, girado."""
    f = MONO_B(13)
    tmp = Image.new("RGBA", (190, 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(tmp)
    largura = d.textlength(texto, font=f) + 22
    x0 = (190 - largura) / 2
    d.rounded_rectangle([x0, 6, x0 + largura, 34], radius=5, outline=cor + (255,), width=3)
    d.rounded_rectangle([x0 + 3, 9, x0 + largura - 3, 31], radius=4, outline=cor + (160,), width=1)
    d.text((95, 20), texto, font=f, fill=cor + (255,), anchor="mm")
    girado = tmp.rotate(angulo, expand=True, resample=Image.BICUBIC)
    base.paste(girado, (int(centro[0] - girado.width / 2), int(centro[1] - girado.height / 2)), girado)


def cena(angulo_cancela=-16, luz_acesa=True):
    img = Image.new("RGB", (LARGURA, ALTURA), PAREDE)
    d = ImageDraw.Draw(img)
    # tijolos da parede
    for y in range(0, ALTURA, 46):
        d.line([(0, y), (LARGURA, y)], fill=(80, 90, 70), width=2)
    for x in range(0, LARGURA, 92):
        d.line([(x, 0), (x, ALTURA)], fill=(80, 90, 70), width=2)
    # placa da rua
    d.rounded_rectangle([18, 12, 330, 42], radius=5, fill=(31, 77, 46), outline=(232, 236, 217), width=3)
    d.text((174, 27), "RUA DAS DEPENDENCIAS - No 708", font=MONO_B(13), fill=(242, 245, 233), anchor="mm")

    # --- guarita ---
    d.rounded_rectangle([18, 58, 252, 398], radius=8, fill=CREME_ESCURO, outline=(60, 70, 54), width=3)
    # toldo listrado
    for i in range(7):
        cor = VERDE_CLARO if i % 2 == 0 else CREME
        x = 18 + i * 34
        d.polygon([(x, 58), (x + 34, 58), (x + 30, 96), (x + 4, 96)], fill=cor)
    d.rectangle([18, 92, 252, 98], fill=(31, 77, 46))
    # janela gradeada com o porteiro
    d.rounded_rectangle([42, 112, 228, 228], radius=4, fill=(126, 150, 120), outline=(60, 70, 54), width=4)
    d.ellipse([112, 140, 158, 186], fill=(232, 185, 138))  # cabeça
    d.rounded_rectangle([106, 128, 164, 146], radius=5, fill=VERDE)  # boné
    d.polygon([(92, 228), (104, 192), (166, 192), (178, 228)], fill=VERDE)  # uniforme
    d.rounded_rectangle([126, 196, 144, 220], radius=2, fill=CREME, outline=VERMELHO, width=2)  # crachá dele
    for x in range(66, 228, 27):
        d.line([(x, 112), (x, 228)], fill=(40, 48, 38), width=4)
    if luz_acesa:
        d.ellipse([204, 120, 220, 136], fill=(221, 51, 51), outline=(140, 20, 20), width=2)
    else:
        d.ellipse([204, 120, 220, 136], fill=(120, 60, 55), outline=(90, 40, 38), width=2)
    # placa da portaria + score
    d.rounded_rectangle([42, 240, 228, 292], radius=4, fill=VERDE, outline=(201, 185, 106), width=2)
    d.text((135, 258), "PORTARIA 708", font=SANS_B(19), fill=CREME, anchor="mm")
    d.text((135, 280), "GUARDIAO DE DEPENDENCIAS", font=MONO(10), fill=CREME, anchor="mm")
    d.text((98, 330), "41/100", font=MONO_B(34), fill=TINTA, anchor="mm")
    carimbo(img, "NOTA D", (202, 330), VERMELHO, angulo=-8)
    d.text((135, 358), "cracha vencido nao entra", font=MONO(12), fill=CINZA_TEXTO, anchor="mm")
    d.text((135, 376), "13 declaradas - 4 vulns", font=MONO(12), fill=CINZA_TEXTO, anchor="mm")

    # --- livro de visitas ---
    d.rounded_rectangle([272, 58, 802, 398], radius=10, fill=CREME, outline=(93, 74, 47), width=3)
    d.line([(292, 58), (292, 398)], fill=(179, 38, 30), width=2)
    d.text((308, 84), "Livro de visitas", font=SERIF_B(26), fill=TINTA, anchor="lm")
    d.text((308, 108), "portaria-digital@2.4.1 - snapshot e avisos locais (offline)", font=MONO(12), fill=CINZA_TEXTO, anchor="lm")
    d.line([(308, 122), (782, 122)], fill=(201, 185, 106), width=2)
    d.text(
        (308, 134),
        "10 desatualizadas (5 major, 3 minor, 2 patch) - 3 em dia",
        font=MONO_B(12.5), fill=TINTA, anchor="lm",
    )
    y = 158
    for nome, versoes, cor, rotulo in LINHAS:
        d.line([(308, y + 16), (782, y + 16)], fill=(201, 212, 228), width=1)
        # crachá
        d.rounded_rectangle([312, y - 13, 338, y + 15], radius=4, fill=cor, outline=(60, 55, 40), width=2)
        d.rounded_rectangle([319, y - 9, 331, y - 4], radius=2, fill=CREME)
        d.ellipse([318, y - 1, 332, y + 13], fill=(255, 255, 255))
        d.text((348, y), nome, font=MONO_B(15), fill=TINTA, anchor="lm")
        d.text((500, y), versoes, font=MONO(13), fill=CINZA_TEXTO, anchor="lm")
        carimbo(img, rotulo, (712, y), cor if cor != AMBAR else (154, 106, 0))
        y += 33
    d.text(
        (308, 388),
        "ocorrencias: 1 critica, 1 alta, 1 media, 1 baixa",
        font=MONO(12), fill=VERMELHO, anchor="lm",
    )

    # --- cancela ---
    px, py = 52, 440
    d.rounded_rectangle([px - 16, py - 44, px + 16, py], radius=4, fill=(60, 70, 54))
    ang = math.radians(angulo_cancela)
    comprimento = 235
    ex, ey = px + comprimento * math.cos(ang), py - 38 + comprimento * math.sin(ang)
    for i in range(11):
        t0, t1 = i / 11, (i + 1) / 11
        cor = VERMELHO if i % 2 == 0 else CREME
        d.line(
            [(px + (ex - px) * t0, py - 38 + (ey - (py - 38)) * t0),
             (px + (ex - px) * t1, py - 38 + (ey - (py - 38)) * t1)],
            fill=cor, width=13,
        )
    d.ellipse([px - 9, py - 47, px + 9, py - 29], fill=(40, 48, 38))
    d.text((560, 438), "ARA 708 - so em 127.0.0.1:7080 - nada sai da maquina", font=MONO(12), fill=(223, 228, 207), anchor="mm")
    return img


def main():
    assets = os.path.join(RAIZ, "assets")
    os.makedirs(assets, exist_ok=True)
    print_img = cena(angulo_cancela=-9, luz_acesa=True)
    print_img.save(os.path.join(assets, "print.png"))
    quadros = []
    for i in range(12):
        # cancela sobe e desce (senoide), luz pisca a cada 3 quadros
        angulo = -5 - 24 * (0.5 - 0.5 * math.cos(2 * math.pi * i / 12))
        quadros.append(cena(angulo_cancela=angulo, luz_acesa=(i % 3 != 2)))
    quadros[0].save(
        os.path.join(assets, "demo.gif"),
        save_all=True,
        append_images=quadros[1:],
        duration=150,
        loop=0,
    )
    print("assets/print.png e assets/demo.gif gerados (820x460, GIF com 12 quadros)")


if __name__ == "__main__":
    main()
