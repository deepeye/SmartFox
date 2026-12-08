# 安装 NLTK
pip install nltk

# 创建 NLTK 数据目录
mkdir -p nltk_data

# 下载所需语料
python -m nltk.downloader -d ./nltk_data \
  punkt_tab \
  averaged_perceptron_tagger_eng \
  stopwords
