from PIL import Image, ImageDraw, ImageFont
import qrcode, os, sys

W, H = 2480, 3508  # A4 portrait @ 300 dpi
img = Image.new("RGB", (W, H), "#F7F8FC")
draw = ImageDraw.Draw(img)

FONT_DIR = "/usr/share/fonts/truetype/dejavu"
def font(name, size):
    return ImageFont.truetype(os.path.join(FONT_DIR, name), size)
REG, BOLD = "DejaVuSans.ttf", "DejaVuSans-Bold.ttf"

NAVY, GOLD, INK, MUTED = "#172B70", "#E6AD45", "#333B52", "#4A5268"

# Header
draw.rectangle((0, 0, W, 520), fill=NAVY)
draw.rectangle((0, 500, W, 530), fill=GOLD)
# College logos (Gujarat University + LJCCA) on white rounded tiles
HERE = os.path.dirname(os.path.abspath(__file__))
TILE, PAD = 230, 16
for i, name in enumerate(["logo_gu.png", "logo_ljcca.png"]):
    x, y = 150 + i*(TILE + 30), 145
    draw.rounded_rectangle((x, y, x+TILE, y+TILE), radius=40, fill="#FFFFFF")
    logo = Image.open(os.path.join(HERE, name)).convert("RGB")
    k = min((TILE-2*PAD)/logo.width, (TILE-2*PAD)/logo.height)  # scale up or down to fit
    logo = logo.resize((round(logo.width*k), round(logo.height*k)), Image.Resampling.LANCZOS)
    img.paste(logo, (x + (TILE-logo.width)//2, y + (TILE-logo.height)//2))
TX = 150 + 2*TILE + 30 + 70
draw.text((TX, 150), "EXAM CALLING SYSTEM", font=font(BOLD, 48), fill="#F2C66D")
draw.text((TX, 225), "STUDENT FEEDBACK FORM", font=font(BOLD, 86), fill="#FFFFFF")
draw.text((TX+5, 350), "YOUR VOICE HELPS US MAKE EXAMS BETTER", font=font(REG, 34), fill="#DCE4FF")

# Main heading
draw.text((W//2, 665), "SCAN THE QR CODE", font=font(BOLD, 76), fill=NAVY, anchor="mm")
draw.text((W//2, 755), "Use your phone camera to open the feedback form",
          font=font(REG, 36), fill=MUTED, anchor="mm")

# QR (high error correction so it still scans when printed/laminated)
URL = "https://feedback-form-alpha-six.vercel.app/"
qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H, box_size=20, border=2)
qr.add_data(URL)
qr.make(fit=True)
qr_img = qr.make_image(fill_color="#080B14", back_color="white").convert("RGB")

card_left, card_top, card_size = 390, 900, 1700
draw.rounded_rectangle((card_left-30, card_top-30, card_left+card_size+30, card_top+card_size+30),
                       radius=70, fill="#FFFFFF", outline=GOLD, width=14)
qr_img = qr_img.resize((card_size, card_size), Image.Resampling.NEAREST)
img.paste(qr_img, (card_left, card_top))

draw.text((W//2, 2700), URL.replace("https://", "").rstrip("/"),
          font=font(BOLD, 38), fill=INK, anchor="mm")

# Three step cards
cards = [
    ("1", "SCAN QR", "Open your phone camera\nand scan the QR code."),
    ("2", "FILL THE FORM", "Enter the required details\nand share your feedback."),
    ("3", "SUBMIT", "Review your responses\nand submit the form."),
]
margin, gap = 150, 35
cw = (W - 2*margin - 2*gap) // 3
top, bottom = 2800, 3230
for i, (num, title, body) in enumerate(cards):
    x1 = margin + i*(cw + gap); x2 = x1 + cw; cx = (x1 + x2)//2
    draw.rounded_rectangle((x1, top, x2, bottom), radius=42, fill="#E9ECF7", outline="#D7DCEC", width=4)
    draw.ellipse((cx-48, top+38, cx+48, top+134), fill=NAVY)
    draw.text((cx, top+86), num, font=font(BOLD, 58), fill="#FFFFFF", anchor="mm")
    draw.text((cx, top+195), title, font=font(BOLD, 40), fill=NAVY, anchor="mm")
    draw.multiline_text((cx, top+300), body, font=font(REG, 32), fill=INK,
                        anchor="mm", align="center", spacing=14)

# Footer
draw.rectangle((0, 3335, W, H), fill=NAVY)
draw.text((W//2, 3421), "THANK YOU FOR YOUR VALUABLE FEEDBACK",
          font=font(BOLD, 44), fill="#FFFFFF", anchor="mm")

out = sys.argv[1] if len(sys.argv) > 1 else "exam_calling_system_feedback_qr_poster.png"
img.save(out, dpi=(300, 300))
img.save(out.rsplit(".", 1)[0] + ".pdf", resolution=300)
print(out)
