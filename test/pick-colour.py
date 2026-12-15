from PIL import Image
im = Image.open('/downloads/131785-2a4c3e37-5c81eb3d.jpg').convert('RGB')
w, h = im.size
print('size', w, h)
rows = []
for y in range(700, 2400, 3):
    sat = 0
    for x in range(80, 1000, 6):
        r, g, b = im.getpixel((x, y))
        mx, mn = max(r, g, b), min(r, g, b)
        if mx > 45 and mx - mn > 35:
            sat += 1
    if sat > 20:
        rows.append((y, sat))
print('candidate rows', rows[:10], '...', rows[-5:] if rows else None)
if rows:
    y = rows[len(rows)//2][0]
    # sample across the row
    samples = []
    x = 60
    while x < 1030:
        r, g, b = im.getpixel((x, y))
        samples.append((x, (r, g, b)))
        x += 30
    for x, c in samples:
        print(x, c, '#%02x%02x%02x' % c)
