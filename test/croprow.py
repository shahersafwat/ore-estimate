from PIL import Image
im = Image.open('/downloads/131788-a9e27b6f-4cbfc304.jpg').convert('RGB')
crop = im.crop((60, 780, 1020, 900)).resize((960*2, 120*2), Image.LANCZOS)
crop.save('/downloads/ore-swrow.png')
print('saved', crop.size)
