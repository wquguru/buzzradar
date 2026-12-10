ALTER TABLE topics ADD COLUMN zh_posts INTEGER NOT NULL DEFAULT 0;
UPDATE topics SET zh_posts = (
  SELECT count(*) FROM topic_posts tp JOIN posts p ON p.id = tp.post_id
  WHERE tp.topic_id = topics.id AND p.text GLOB '*[一-鿿]*[一-鿿]*[一-鿿]*[一-鿿]*'
);
