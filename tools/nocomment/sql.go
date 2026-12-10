package main

func sqlCommentLines(source []byte) []int {
	text := []rune(string(source))
	line := 1
	var found []int
	for index := 0; index < len(text); index++ {
		r := text[index]
		next := rune(0)
		if index+1 < len(text) {
			next = text[index+1]
		}
		switch {
		case r == '\n':
			line++
		case r == '-' && next == '-':
			found = append(found, line)
			for index < len(text) && text[index] != '\n' {
				index++
			}
			index--
		case r == '/' && next == '*':
			found = append(found, line)
			index += 2
			for index < len(text) && (text[index] != '*' || index+1 >= len(text) || text[index+1] != '/') {
				if text[index] == '\n' {
					line++
				}
				index++
			}
			index++
		case r == '\'' || r == '"':
			index++
			for index < len(text) && text[index] != r {
				if text[index] == '\n' {
					line++
				}
				index++
			}
		}
	}
	return found
}
