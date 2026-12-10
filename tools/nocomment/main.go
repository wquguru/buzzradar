package main

import (
	"bytes"
	"flag"
	"fmt"
	"io"
	"os"
	"os/exec"
	"strings"
)

type sourceReader func(path string) ([]byte, error)

func main() {
	staged := flag.Bool("staged", false, "check files staged for commit")
	all := flag.Bool("all", false, "check every tracked file")
	flag.Parse()
	os.Exit(run(*staged, *all, flag.Args(), os.Stdout))
}

func run(staged, all bool, args []string, out io.Writer) int {
	paths, read, err := selectSources(staged, all, args)
	if err != nil {
		_, _ = fmt.Fprintln(out, err)
		return 2
	}
	findings, err := scanAll(paths, read)
	if err != nil {
		_, _ = fmt.Fprintln(out, err)
		return 2
	}
	for _, finding := range findings {
		_, _ = fmt.Fprintf(out, "%s:%d: comments are not allowed\n", finding.Path, finding.Line)
	}
	if len(findings) > 0 {
		return 1
	}
	return 0
}

func selectSources(staged, all bool, args []string) ([]string, sourceReader, error) {
	switch {
	case staged:
		paths, err := gitLines("diff", "--cached", "--name-only", "--diff-filter=ACMR")
		return paths, readStaged, err
	case all:
		paths, err := gitLines("ls-files")
		return paths, os.ReadFile, err
	default:
		return args, os.ReadFile, nil
	}
}

func scanAll(paths []string, read sourceReader) ([]Finding, error) {
	var findings []Finding
	for _, path := range paths {
		if languageOf(path) == unsupported || isIgnoredPath(path) {
			continue
		}
		source, err := read(path)
		if err != nil {
			return nil, fmt.Errorf("read %s: %w", path, err)
		}
		findings = append(findings, Scan(path, source)...)
	}
	return findings, nil
}

func readStaged(path string) ([]byte, error) {
	return exec.Command("git", "show", ":"+path).Output()
}

func gitLines(args ...string) ([]string, error) {
	output, err := exec.Command("git", args...).Output()
	if err != nil {
		return nil, fmt.Errorf("git %s: %w", strings.Join(args, " "), err)
	}
	var lines []string
	for line := range bytes.SplitSeq(bytes.TrimSpace(output), []byte("\n")) {
		if len(line) > 0 {
			lines = append(lines, string(line))
		}
	}
	return lines, nil
}
